#!/usr/bin/env node
/**
 * Checks the dependencies a change adds, whatever wrote it:
 *   - offline (default): a new name one edit away from a well-known package
 *     in the same ecosystem, or that differs only by separators or a scope,
 *     is a likely typosquat or hallucination
 *   - with --registry (network; needs the user's authorization): a package
 *     the registry does not know does not exist, and one first published in
 *     the last 30 days is too new to trust without review
 *
 * Reads a unified diff and finds added lines in package.json,
 * requirements*.txt, pyproject.toml, go.mod, Cargo.toml, and Gemfile.
 * It never installs or runs a package.
 *
 * Usage: node check-dependencies.mjs [--json] [--registry] <change.diff | ->
 * Exits 1 on any problem, 2 on bad usage. Zero dependencies.
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const NEW_DAYS = 30;

export const WELL_KNOWN = {
  npm: ['react', 'react-dom', 'express', 'lodash', 'axios', 'moment', 'dayjs', 'chalk', 'commander', 'debug', 'dotenv', 'uuid', 'yargs', 'request', 'webpack', 'typescript', 'eslint', 'prettier', 'jest', 'mocha', 'vitest', 'next', 'vue', 'svelte', 'jquery', 'underscore', 'async', 'bluebird', 'body-parser', 'cors', 'helmet', 'jsonwebtoken', 'bcrypt', 'mongoose', 'sequelize', 'pg', 'mysql2', 'redis', 'ioredis', 'socket.io', 'ws', 'node-fetch', 'cross-env', 'rimraf', 'glob', 'minimist', 'semver', 'colors', 'zod', 'ajv', 'esbuild', 'vite', 'rollup', 'babel-core', 'core-js', 'tslib', 'rxjs', 'electron'],
  pypi: ['requests', 'numpy', 'pandas', 'django', 'flask', 'fastapi', 'pydantic', 'sqlalchemy', 'boto3', 'botocore', 'urllib3', 'certifi', 'idna', 'charset-normalizer', 'setuptools', 'wheel', 'pip', 'six', 'python-dateutil', 'pytz', 'pyyaml', 'jinja2', 'markupsafe', 'click', 'attrs', 'cryptography', 'pyjwt', 'paramiko', 'psycopg2', 'psycopg2-binary', 'pymysql', 'redis', 'celery', 'pytest', 'tox', 'black', 'flake8', 'mypy', 'scipy', 'matplotlib', 'scikit-learn', 'tensorflow', 'torch', 'beautifulsoup4', 'lxml', 'pillow', 'httpx', 'aiohttp', 'uvicorn', 'gunicorn', 'openai', 'colorama', 'tqdm', 'rich'],
  go: ['github.com/gin-gonic/gin', 'github.com/gorilla/mux', 'github.com/sirupsen/logrus', 'github.com/stretchr/testify', 'github.com/spf13/cobra', 'github.com/spf13/viper', 'github.com/pkg/errors', 'github.com/google/uuid', 'github.com/golang-jwt/jwt', 'github.com/lib/pq', 'github.com/go-sql-driver/mysql', 'github.com/redis/go-redis', 'go.uber.org/zap', 'golang.org/x/crypto', 'golang.org/x/net', 'google.golang.org/grpc', 'gopkg.in/yaml.v3'],
  cargo: ['serde', 'serde_json', 'tokio', 'rand', 'clap', 'anyhow', 'thiserror', 'log', 'env_logger', 'regex', 'reqwest', 'hyper', 'axum', 'futures', 'chrono', 'uuid', 'lazy_static', 'once_cell', 'itertools', 'bytes', 'tracing', 'sqlx', 'diesel'],
  rubygems: ['rails', 'rack', 'rake', 'bundler', 'nokogiri', 'devise', 'puma', 'sidekiq', 'rspec', 'json', 'activesupport', 'pg', 'mysql2', 'redis', 'faraday', 'httparty', 'jwt', 'bcrypt', 'rubocop', 'sinatra'],
};

const ECOSYSTEM = [
  [/(^|\/)package\.json$/, 'npm'],
  [/(^|\/)requirements[^/]*\.txt$|(^|\/)pyproject\.toml$/, 'pypi'],
  [/(^|\/)go\.mod$/, 'go'],
  [/(^|\/)Cargo\.toml$/, 'cargo'],
  [/(^|\/)Gemfile$/, 'rubygems'],
];

function nameFrom(ecosystem, line) {
  const text = line.trim();
  switch (ecosystem) {
    case 'npm': {
      // Only version or source specifiers, so script entries such as "test": "jest" are skipped.
      const match = /^"((?:@[\w.-]+\/)?[\w.-]+)"\s*:\s*"([^"]*)"\s*,?$/.exec(text);
      return match && /^(?:[\^~]|[<>]=?|=)?\s*v?\d|^\*$|^(?:latest|next)$|^(?:workspace|npm|file|link|git\+?\w*|github|https?):/.test(match[2]) ? match[1] : undefined;
    }
    case 'pypi': return /^["']?([A-Za-z0-9][\w.-]*)(?:\[[^\]]*\])?\s*(?:[=<>!~;]|["',]|$)/.exec(text)?.[1];
    case 'go': return /^(?:require\s+)?([\w.-]+\.[a-z]{2,}\/[\w./-]+)\s+v\d/.exec(text)?.[1];
    case 'cargo': return /^([\w-]+)\s*=\s*(?:"|\{)/.exec(text)?.[1];
    case 'rubygems': return /^gem\s+["']([\w.-]+)["']/.exec(text)?.[1];
    default: return undefined;
  }
}

const NOT_DEPENDENCIES = new Set(['name', 'version', 'description', 'main', 'type', 'license', 'private', 'module', 'go', 'edition', 'authors', 'requires-python', 'readme', 'dependencies', 'optional-dependencies', 'requires', 'build-backend', 'homepage', 'repository', 'scripts', 'source']);

export function addedDependencies(diff) {
  const found = [];
  let ecosystem = null;
  for (const line of diff.split('\n')) {
    const file = /^\+\+\+ b\/(.+)$/.exec(line)?.[1];
    if (file !== undefined) {
      ecosystem = ECOSYSTEM.find(([pattern]) => pattern.test(file))?.[1] ?? null;
      continue;
    }
    if (!ecosystem || !line.startsWith('+') || line.startsWith('+++')) continue;
    const name = nameFrom(ecosystem, line.slice(1));
    if (name && !NOT_DEPENDENCIES.has(name.toLowerCase())) found.push({ ecosystem, name });
  }
  return found.filter((dep, i) => found.findIndex(d => d.ecosystem === dep.ecosystem && d.name === dep.name) === i);
}

function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

const fold = name => name.toLowerCase().replace(/^@[^/]+\//, '').replace(/[-_.]/g, '');

export function nearMiss({ ecosystem, name }) {
  const known = WELL_KNOWN[ecosystem] ?? [];
  // PyPI treats -, _ and . as the same (PEP 503); npm and the others do not.
  const lower = ecosystem === 'pypi' ? name.toLowerCase().replace(/[-_.]+/g, '-') : name.toLowerCase();
  if (known.includes(lower)) return null;
  for (const target of known) {
    if (fold(name) === fold(target)) return target;
    if (Math.min(lower.length, target.length) >= 4 && distance(lower, target) === 1) return target;
  }
  return null;
}

const REGISTRY = {
  npm: name => `https://registry.npmjs.org/${name.replace('/', '%2F')}`,
  pypi: name => `https://pypi.org/pypi/${encodeURIComponent(name)}/json`,
  go: name => `https://proxy.golang.org/${name.toLowerCase().replace(/[A-Z]/g, c => `!${c.toLowerCase()}`)}/@v/list`,
  cargo: name => `https://crates.io/api/v1/crates/${encodeURIComponent(name)}`,
  rubygems: name => `https://rubygems.org/api/v1/versions/${encodeURIComponent(name)}.json`,
};

function firstPublished(ecosystem, body) {
  try {
    const data = JSON.parse(body);
    if (ecosystem === 'npm') return data.time?.created;
    if (ecosystem === 'pypi') return Object.values(data.releases ?? {}).flat().map(file => file.upload_time_iso_8601).filter(Boolean).sort()[0];
    if (ecosystem === 'cargo') return data.crate?.created_at;
    if (ecosystem === 'rubygems') return data.map(v => v.created_at).filter(Boolean).sort()[0];
  } catch {
    return undefined;
  }
  return undefined;
}

export async function registryProblems(dep, { fetchImpl = fetch, now = Date.now() } = {}) {
  const response = await fetchImpl(REGISTRY[dep.ecosystem](dep.name), { headers: { 'user-agent': 'agent-skills check-dependencies' } });
  if (response.status === 404 || response.status === 410) {
    return [{ rule: 'missing', message: `${dep.ecosystem} package ${dep.name} does not exist in its registry` }];
  }
  if (!response.ok) return [{ rule: 'registry', message: `${dep.ecosystem} registry answered ${response.status} for ${dep.name}; existence not confirmed` }];
  const created = firstPublished(dep.ecosystem, await response.text());
  if (created && now - Date.parse(created) < NEW_DAYS * 86_400_000) {
    return [{ rule: 'new', message: `${dep.ecosystem} package ${dep.name} was first published ${created.slice(0, 10)}, under ${NEW_DAYS} days ago` }];
  }
  return [];
}

export async function checkDependencies(diff, { registry = false, fetchImpl, now } = {}) {
  const deps = addedDependencies(diff);
  const problems = [];
  for (const dep of deps) {
    const target = nearMiss(dep);
    if (target) problems.push({ rule: 'near-miss', message: `${dep.ecosystem} package ${dep.name} is one edit from the well-known ${target}; confirm it is intended` });
    if (registry) problems.push(...await registryProblems(dep, { fetchImpl, now }));
  }
  return { deps, problems };
}

async function main() {
  const args = process.argv.slice(2);
  const json = args.includes('--json');
  const registry = args.includes('--registry');
  const files = args.filter(arg => !arg.startsWith('--') || arg === '-');
  if (files.length !== 1 || args.some(arg => arg.startsWith('--') && !['--json', '--registry'].includes(arg))) {
    console.error('Usage: node check-dependencies.mjs [--json] [--registry] <change.diff | ->');
    process.exit(2);
  }
  let diff;
  try {
    diff = fs.readFileSync(files[0] === '-' ? 0 : files[0], 'utf8');
  } catch (error) {
    console.error(`check-dependencies: cannot read ${files[0]}: ${error.code ?? error.message}`);
    process.exit(2);
  }
  const { deps, problems } = await checkDependencies(diff, { registry });
  if (json) console.log(JSON.stringify({ dependencies: deps, problems, registry }, null, 2));
  else {
    for (const p of problems) console.log(`${p.rule}: ${p.message}`);
    console.log(`Checked ${deps.length} added dependenc${deps.length === 1 ? 'y' : 'ies'}${registry ? ' against their registries' : ' offline'}: ${problems.length} problem(s).`);
  }
  process.exit(problems.length ? 1 : 0);
}

// Compare real paths, so a symlinked or space-containing path still runs.
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) main();
