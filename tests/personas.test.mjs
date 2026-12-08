import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { validatePersona, validateAuthorReviewer } from '../scripts/check-personas.mjs';

test('all seven personas validate', () => {
  const dir = new URL('../docs/personas/', import.meta.url);
  const files = fs.readdirSync(dir).filter(file => file.endsWith('.json'));
  assert.deepEqual(files.length, 7);
  for (const file of files) {
    const persona = JSON.parse(fs.readFileSync(new URL(file, dir), 'utf8'));
    assert.deepEqual(validatePersona(persona), [], file);
  }
});

test('missing skill and role page fail', () => {
  const persona = { name: 'bad', role_page: 'docs/roles/no.md', stance: 'Write code.', skills: ['no-such-skill'], allow: { run: [], write: ['docs/**'] } };
  assert.ok(validatePersona(persona).length >= 2);
});

test('a persona cannot approve and author and reviewer cannot share one file', () => {
  assert.ok(validatePersona({ name: 'a', role_page: 'docs/roles/qa.md', stance: 'Approve the result.', skills: ['test-plan-author'], allow: { run: [], write: ['docs/**'] } }).some(problem => /approve/.test(problem)));
  assert.equal(validateAuthorReviewer({ skills: ['peer-code-review'], allow: { write: ['src/**'] } }), true);
});
