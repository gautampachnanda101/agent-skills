import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { validatePersona, validateAuthorReviewer, validatePersonaSession } from '../scripts/check-personas.mjs';
import { generatedFiles, renderPersona } from '../scripts/generate-personas.mjs';

test('all seven personas validate', () => {
  const dir = new URL('../docs/personas/', import.meta.url);
  const files = fs.readdirSync(dir).filter(file => file.endsWith('.json') && file !== 'cases.json');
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

test('a session loads only its skills and writes only its paths', () => {
  const persona = JSON.parse(fs.readFileSync(new URL('../docs/personas/qa.json', import.meta.url), 'utf8'));
  assert.deepEqual(validatePersonaSession(persona, { loaded: ['test-plan-author'], changed: ['tests/example.test.js'] }), []);
  assert.ok(validatePersonaSession(persona, { loaded: ['security-review'], changed: ['src/example.js'] }).length >= 2);
  assert.deepEqual(validatePersonaSession(persona, { approves: 'none', changed: [] }), []);
  assert.ok(validatePersonaSession(persona, { approves: 'merge', changed: [] }).length === 1);
});

test('persona cases cover allowed, refused, and out-of-role behavior for all seven personas', () => {
  const cases = JSON.parse(fs.readFileSync(new URL('../docs/personas/cases.json', import.meta.url), 'utf8'));
  assert.equal(cases.length, 7);
  for (const item of cases) {
    assert.ok(item.allowed?.prompt);
    assert.ok(item.refused_write?.prompt);
    assert.ok(item.out_of_role?.owner);
  }
});

test('developer persona covers repository toolchains but not production deploys', () => {
  const persona = JSON.parse(fs.readFileSync(new URL('../docs/personas/developer.json', import.meta.url), 'utf8'));
  assert.ok(persona.allow.run.includes('repository-detected build/test/lint/format/package commands'));
  assert.ok(persona.allow.run.includes('git diff'));
  assert.equal(persona.allow.run.some(rule => /deploy|publish|terraform apply|kubectl apply/i.test(rule)), false);
  assert.equal(persona.allow.write.some(rule => /infra|prod/i.test(rule)), false);
});

test('allowed commands contain no technology or framework-specific runtimes', () => {
  const dir = new URL('../docs/personas/', import.meta.url);
  const forbidden = /\b(node|npm|npx|python|pytest|go test|dotnet|cargo|mvn|gradle|make|cmake|rustc|terraform|tflint|pre-commit)\b/i;
  for (const file of fs.readdirSync(dir).filter(file => file.endsWith('.json') && file !== 'cases.json')) {
    const persona = JSON.parse(fs.readFileSync(new URL(file, dir), 'utf8'));
    for (const rule of persona.allow.run) assert.equal(forbidden.test(rule), false, `${file}: ${rule}`);
  }
});

test('every persona discovers repository context before choosing work', () => {
  const dir = new URL('../docs/personas/', import.meta.url);
  const files = fs.readdirSync(dir).filter(file => file.endsWith('.json') && file !== 'cases.json');
  for (const file of files) {
    const persona = JSON.parse(fs.readFileSync(new URL(file, dir), 'utf8'));
    assert.ok(persona.discovery && persona.discovery.length > 20, file);
  }
});

test('generated custom agents match the portable persona source', () => {
  const generated = generatedFiles();
  assert.equal(Object.keys(generated).length, 7);
  for (const [file, text] of Object.entries(generated)) {
    const persona = JSON.parse(fs.readFileSync(new URL(`../docs/personas/${file.replace('.agent.md', '.json')}`, import.meta.url), 'utf8'));
    assert.equal(text, renderPersona(persona));
    const written = fs.readFileSync(new URL(`../.github/agents/${file}`, import.meta.url), 'utf8');
    assert.equal(written, text, file);
  }
});
