import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = path.resolve(import.meta.dirname, '..');
const routing = JSON.parse(fs.readFileSync(path.join(root, 'tests', 'routing-prompts.json'), 'utf8'));

test('public skill pages contain concrete evidence-linked examples', () => {
  for (const [skill, set] of Object.entries(routing.skills)) {
    const file = path.join(root, 'docs', 'skills', `${skill}.md`);
    assert.ok(fs.existsSync(file), `missing docs page for ${skill}`);
    const text = fs.readFileSync(file, 'utf8');
    assert.match(text, /<!-- generated:concrete-examples:start -->/);
    assert.match(text, /<!-- generated:concrete-examples:end -->/);
    assert.match(text, /## Concrete example/);
    assert.ok(text.includes(set.wins[0]), `${skill} missing its concrete routing prompt`);
    assert.match(text, /routing prompt fixture/);

    const evalFile = path.join(root, 'skills', skill, 'evals', 'evals.json');
    if (fs.existsSync(evalFile)) assert.match(text, /behavior eval/i);
  }
});

test('usage has one concrete evidence table and every routing skill is listed', () => {
  const text = fs.readFileSync(path.join(root, 'docs', 'usage.md'), 'utf8');
  assert.match(text, /## Concrete, evidence-linked examples/);
  for (const skill of Object.keys(routing.skills)) {
    assert.ok(text.includes(`${skill}.md`), `usage missing ${skill}`);
  }
});
