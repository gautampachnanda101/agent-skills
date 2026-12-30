import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { anchors, brokenLinks, links, slug } from '../scripts/check-doc-links.mjs';

test('headings get the anchors MkDocs gives them', () => {
  assert.equal(slug('Phase 13: the lifecycle harness, loops and personas'), 'phase-13-the-lifecycle-harness-loops-and-personas');
  assert.equal(slug('The `allow` field'), 'the-allow-field');
  assert.equal(slug('See [the plan](plan.md) first'), 'see-the-plan-first');
  const found = anchors('# Title\n\n## Usage\n\n## Usage\n\n```sh\n# not a heading\n```\n');
  assert.deepEqual([...found], ['title', 'usage', 'usage_1']);
});

test('links in code are not checked, and web links are skipped', () => {
  const text = 'See [a](a.md#x) and [web](https://example.com).\n\n```md\n[b](missing.md)\n```\n\nAlso `[c](c.md)`.\n';
  assert.deepEqual(links(text), [{ target: 'a.md', anchor: 'x', line: 1 }]);
});

test('broken targets, missing headings and links out of the site are reported with their line', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'doc-links-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const docs = path.join(dir, 'docs');
  fs.mkdirSync(path.join(docs, 'skills'), { recursive: true });
  fs.writeFileSync(path.join(docs, 'plan.md'), '# Plan\n\n## Phase 13: the harness\n');
  fs.writeFileSync(path.join(docs, 'model-behaviour.md'), '# Model behaviour\n');
  fs.writeFileSync(path.join(docs, 'skills', 'index.md'), [
    '# Skills',
    'See [behaviour](model-behaviour.md).',
    'See [behaviour](../model-behaviour.md).',
    'See [phase](../plan.md#phase-9-the-harness).',
    'See [phase](../plan.md#phase-13-the-harness).',
    'See [readme](../../README.md).',
    'See [here](#skills).',
  ].join('\n'));
  const problems = brokenLinks(docs).map(p => p.replace(/^.*?skills[\\/]index\.md/, 'index.md'));
  assert.deepEqual(problems, [
    'index.md:2: model-behaviour.md does not exist',
    'index.md:4: ../plan.md has no heading for #phase-9-the-harness',
    'index.md:6: ../../README.md is outside ' + path.relative(process.cwd(), docs) + '/, so the site cannot link to it',
  ]);
});
