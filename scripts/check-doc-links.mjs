#!/usr/bin/env node
/**
 * Checks that every relative link in the documentation site resolves: the
 * target page exists inside docs/, and a #heading link names a heading the
 * page has. MkDocs in strict mode fails on the first kind; this finds both
 * before a commit, in a few milliseconds, without Python.
 *
 * Usage: node scripts/check-doc-links.mjs [docs-dir]   (default: docs)
 * Exits 1 when a link is broken.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** The anchor MkDocs gives a heading: lower case, punctuation dropped, spaces to hyphens. */
export function slug(heading) {
  return heading
    .replace(/`/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s+/g, '-');
}

/** Text with fenced code blocks and inline code removed, so links in examples are not checked. */
// Code is blanked out rather than deleted, so line numbers stay right.
const blank = code => code.replace(/[^\n]/g, ' ');
const withoutFences = text => text.replace(/^(```|~~~)[\s\S]*?^\1/gm, blank);
function prose(text) {
  return withoutFences(text).replace(/`[^`\n]*`/g, blank);
}

/** The anchors a page defines: one per heading, numbered like MkDocs when repeated. */
export function anchors(text) {
  const seen = new Map();
  const found = new Set();
  for (const match of withoutFences(text).matchAll(/^#{1,6}\s+(.+?)\s*#*\s*$/gm)) {
    const base = slug(match[1]);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    found.add(count ? `${base}_${count}` : base);
  }
  for (const match of text.matchAll(/\{#([\w-]+)\}|<a\s+(?:name|id)="([\w-]+)"/g)) found.add(match[1] ?? match[2]);
  return found;
}

/** The relative links in a page, as { target, anchor, line }. */
export function links(text) {
  const out = [];
  const lines = prose(text).split('\n');
  lines.forEach((line, i) => {
    for (const match of line.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
      const href = match[1];
      if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('//')) continue;
      const [target, anchor] = href.split('#');
      out.push({ target, anchor, line: i + 1 });
    }
  });
  return out;
}

/** Broken links under a docs folder, as "file:line: why" strings. */
export function brokenLinks(docsDir) {
  const root = path.resolve(docsDir);
  const pages = [];
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.md')) pages.push(full);
    }
  };
  walk(root);
  const cache = new Map();
  const anchorsOf = file => {
    if (!cache.has(file)) cache.set(file, anchors(fs.readFileSync(file, 'utf8')));
    return cache.get(file);
  };
  const problems = [];
  for (const page of pages) {
    const where = line => `${path.relative(process.cwd(), page)}:${line}`;
    for (const { target, anchor, line } of links(fs.readFileSync(page, 'utf8'))) {
      const file = target ? path.resolve(path.dirname(page), decodeURI(target)) : page;
      if (!file.startsWith(root + path.sep)) {
        problems.push(`${where(line)}: ${target} is outside ${path.relative(process.cwd(), root)}/, so the site cannot link to it`);
        continue;
      }
      if (!fs.existsSync(file)) {
        problems.push(`${where(line)}: ${target} does not exist`);
        continue;
      }
      if (anchor && file.endsWith('.md') && !anchorsOf(file).has(anchor)) {
        problems.push(`${where(line)}: ${target || 'this page'} has no heading for #${anchor}`);
      }
    }
  }
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2] ?? 'docs';
  const problems = brokenLinks(dir);
  for (const problem of problems) console.log(problem);
  console.log(`check-doc-links: ${problems.length} broken link(s) in ${dir}/.`);
  process.exit(problems.length ? 1 : 0);
}
