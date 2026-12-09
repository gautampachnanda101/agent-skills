const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');

// Constraints from https://agentskills.io/specification.md
const NAME_LIMIT = 64;
const DESCRIPTION_LIMIT = 1024;
const COMPATIBILITY_LIMIT = 500;
const ALLOWED_FIELDS = new Set(['name', 'description', 'license', 'compatibility', 'metadata', 'allowed-tools']);

function simpleScalar(value) {
  const text = value.trim();
  if (text.length < 2) return text;
  const quote = text[0];
  if ((quote === "'" || quote === '"') && text.endsWith(quote)) return text.slice(1, -1);
  return text;
}

const skillsDir = path.join(root, 'skills');

const skillDirs = fs
  .readdirSync(skillsDir, { withFileTypes: true })
  .filter(entry => entry.isDirectory() && fs.existsSync(path.join(skillsDir, entry.name, 'SKILL.md')))
  .map(entry => entry.name);

assert.ok(skillDirs.length > 0, 'expected at least one skill directory under skills/');

for (const dir of skillDirs) {
  test(`SKILL.md frontmatter conforms to the Agent Skills spec: ${dir}`, () => {
    const file = path.join(skillsDir, dir, 'SKILL.md');
    const text = fs.readFileSync(file, 'utf8');
    const match = /^---\n([\s\S]*?)\n---\n/.exec(text);
    assert.ok(match, `${dir}/SKILL.md must start with YAML frontmatter`);
    const frontmatter = match[1];

    const topLevel = {};
    let currentKey = null;
    for (const line of frontmatter.split('\n')) {
      const key = /^([a-zA-Z][a-zA-Z0-9_-]*):\s*(.*)$/.exec(line);
      const nested = /^ {2}([a-zA-Z][a-zA-Z0-9_-]*):\s*(.*)$/.exec(line);
      if (key) {
        topLevel[key[1]] = key[2].trim() === '' ? {} : simpleScalar(key[2]);
        currentKey = key[1];
      } else if (nested && currentKey) {
        if (typeof topLevel[currentKey] === 'object') {
          topLevel[currentKey][nested[1]] = simpleScalar(nested[2]);
        }
      }
    }

    const name = topLevel.name;
    assert.ok(name, 'name is required');
    assert.ok(name.length <= NAME_LIMIT, `name must be at most ${NAME_LIMIT} characters`);
    const normalizedName = name.normalize('NFKC');
    assert.equal(normalizedName, normalizedName.toLowerCase(), 'name must be lowercase');
    assert.ok(!normalizedName.startsWith('-') && !normalizedName.endsWith('-'), 'name must not start or end with a hyphen');
    assert.ok(!normalizedName.includes('--'), 'name must not contain consecutive hyphens');
    assert.match(normalizedName, /^[\p{L}\p{N}-]+$/u, 'name must contain only letters, digits, and hyphens');
    assert.equal(name, dir, 'name must match the parent directory');

    for (const field of Object.keys(topLevel)) {
      assert.ok(ALLOWED_FIELDS.has(field), `${dir}/SKILL.md uses unexpected frontmatter field ${field}`);
    }

    const description = topLevel.description;
    assert.ok(description, 'description is required');
    assert.ok(description.length <= DESCRIPTION_LIMIT, 'description must be at most 1024 characters');

    assert.equal(typeof topLevel.license, 'string', `${dir}/SKILL.md license must be a string`);
    assert.ok(topLevel.license, `${dir}/SKILL.md must declare a license`);
    assert.ok(topLevel.metadata?.author, `${dir}/SKILL.md metadata.author is required`);
    assert.equal(topLevel.metadata.author, 'gautampachnanda101', `${dir}/SKILL.md metadata.author must identify the repository owner`);

    if (topLevel.compatibility !== undefined) {
      assert.equal(typeof topLevel.compatibility, 'string', 'compatibility must be a string');
      assert.ok(topLevel.compatibility.length > 0, 'compatibility must not be empty');
      assert.ok(topLevel.compatibility.length <= COMPATIBILITY_LIMIT, 'compatibility must be at most 500 characters');
    }
    if (topLevel.metadata !== undefined) {
      assert.equal(typeof topLevel.metadata, 'object', 'metadata must be a string-to-string map');
      for (const [key, value] of Object.entries(topLevel.metadata)) {
        assert.equal(typeof value, 'string', `metadata.${key} must map to a string`);
      }
      assert.match(topLevel.metadata.version ?? '', /^\d+\.\d+\.\d+$/, 'metadata.version must be semantic');
    }
  });
}

// The Agent Skills spec recommends a SKILL.md under 500 lines and about
// 5,000 tokens; detail belongs in guides loaded on demand. Tokens are
// estimated at four characters each.
const LINE_LIMIT = 500;
const TOKEN_LIMIT = 5000;
const HEADROOM_WARNING = 0.9;

test('skills close to the token limit are listed, so the next edit moves detail into a guide', t => {
  const near = skillDirs
    .map(dir => ({ dir, tokens: Math.ceil(fs.readFileSync(path.join(skillsDir, dir, 'SKILL.md'), 'utf8').length / 4) }))
    .filter(item => item.tokens > TOKEN_LIMIT * HEADROOM_WARNING)
    .sort((a, b) => b.tokens - a.tokens);
  for (const item of near) t.diagnostic(`${item.dir}/SKILL.md uses ${item.tokens} of ${TOKEN_LIMIT} tokens (${Math.round(item.tokens / TOKEN_LIMIT * 100)}%); move detail into a guide before adding to it`);
  assert.ok(near.every(item => item.tokens <= TOKEN_LIMIT));
});

for (const dir of skillDirs) {
  test(`SKILL.md stays within the size budget, and every guide is linked: ${dir}`, () => {
    const skillDir = path.join(skillsDir, dir);
    const text = fs.readFileSync(path.join(skillDir, 'SKILL.md'), 'utf8');
    const lines = text.split('\n').length;
    const tokens = Math.ceil(text.length / 4);
    assert.ok(lines <= LINE_LIMIT, `${dir}/SKILL.md has ${lines} lines; the limit is ${LINE_LIMIT}`);
    assert.ok(tokens <= TOKEN_LIMIT, `${dir}/SKILL.md is about ${tokens} tokens; the limit is ${TOKEN_LIMIT}. Move detail into a guide.`);
    const linked = new Set([...text.matchAll(/\]\(\.\/([^)#\s]+)/g)].map(m => m[1]));
    for (const target of linked) {
      assert.ok(fs.existsSync(path.join(skillDir, target)), `${dir}/SKILL.md links to missing ${target}`);
    }
    for (const guide of fs.readdirSync(skillDir).filter(f => f.endsWith('.md') && f !== 'SKILL.md')) {
      assert.ok(linked.has(guide), `${dir}/${guide} is never linked from SKILL.md, so no assistant will load it`);
    }
  });
}

// A "Not for ...; use <skill>" clause steers the assistant to a sibling, so
// every skill it names must exist.
test('every skill a description points to exists', () => {
  for (const dir of skillDirs) {
    const text = fs.readFileSync(path.join(skillsDir, dir, 'SKILL.md'), 'utf8');
    const description = /^description:\s*(.*)$/m.exec(text)?.[1] ?? '';
    for (const clause of description.match(/Not for [^.]*\./g) ?? []) {
      for (const [, name] of clause.matchAll(/\buse ([a-z0-9]+(?:-[a-z0-9]+)+)/g)) {
        assert.ok(skillDirs.includes(name), `${dir}'s description points to ${name}, which is not a skill`);
      }
      for (const [, name] of clause.matchAll(/\bor ([a-z0-9]+(?:-[a-z0-9]+)+) for/g)) {
        assert.ok(skillDirs.includes(name), `${dir}'s description points to ${name}, which is not a skill`);
      }
    }
  }
});

test('every skill has a concrete Gotchas section', () => {
  for (const dir of skillDirs) {
    const text = fs.readFileSync(path.join(skillsDir, dir, 'SKILL.md'), 'utf8');
    assert.match(text, /^## Gotchas\r?\n/m, `${dir}/SKILL.md must include a Gotchas section`);
  }
});

test('documentation uses canonical Agent Skills URLs', () => {
  const files = [
    path.join(root, 'README.md'),
    path.join(root, 'docs', 'contributing.md'),
  ];
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(text, /agentskills\.io\/specification\.md/, `${path.relative(root, file)} uses an obsolete specification URL`);
    assert.doesNotMatch(text, /agentskills\.io\/skill-creation\/best-practices\.md/, `${path.relative(root, file)} uses an obsolete best-practices URL`);
  }
});

test('validator supports general skill directories and opt-in repository rules', t => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-skill-validator-'));
  t.after(() => fs.rmSync(temporary, { recursive: true, force: true }));
  const skill = path.join(temporary, 'example-skill');
  fs.mkdirSync(skill);
  fs.writeFileSync(path.join(skill, 'SKILL.md'), `---
name: example-skill
description: Demonstrate general Agent Skills validation.
---
# Example
`);

  const general = spawnSync(process.execPath, [path.join(root, 'scripts', 'validate-agent-skills.mjs'), skill], { encoding: 'utf8' });
  assert.equal(general.status, 0, general.stderr);

  const repository = spawnSync(process.execPath, [path.join(root, 'scripts', 'validate-agent-skills.mjs'), '--repository', skill], { encoding: 'utf8' });
  assert.notEqual(repository.status, 0);
  assert.match(repository.stderr, /repository publication requires/);
});
