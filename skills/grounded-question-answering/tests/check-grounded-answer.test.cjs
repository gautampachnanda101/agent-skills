const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');

const script = path.resolve(__dirname, '..', 'scripts', 'check-grounded-answer.mjs');
const load = () => import(script);
const good = fs.readFileSync(path.join(__dirname, 'fixtures', 'reply', 'answer.md'), 'utf8');

test('a grounded answer with cited claims and resolvable locators passes', async () => {
  const { checkAnswer } = await load();
  assert.deepEqual(checkAnswer(good), []);
});

test('missing citations, targets, locators, and sections fail', async () => {
  const { checkAnswer } = await load();
  const rules = text => checkAnswer(text).map(problem => problem.rule);
  assert.ok(rules(good.replace('- OIDC Core says the ID Token\'s `iss` value identifies the issuer [S1].', '- OIDC Core says the ID Token\'s `iss` value identifies the issuer.')).includes('citation'));
  assert.ok(rules(good.replace('[S1, S2]', '[S1, S9]')).includes('citation-target'));
  assert.ok(rules(good.replace('OpenID Connect Core 1.0, section 2, <https://openid.net/specs/openid-connect-core-1_0.html#IDToken>, accessed 2026-12-05', 'unlocated source')).some(rule => rule === 'locator'));
  assert.ok(rules(good.replace('## Conflicts and gaps', '## Unchecked notes')).includes('section'));
  assert.ok(rules(good + '\nTODO: fill in next fact\n').includes('placeholder'));
});

test('a podcast or blog source must be marked lead-only and cannot support a fact', async () => {
  const { checkAnswer } = await load();
  const rules = checkAnswer(good.replace('- [S1] OpenID Connect Core 1.0', '- [S1] Blog: OIDC myths, post')).map(problem => problem.rule);
  assert.ok(rules.includes('source-type'));
  // The replacement leaves a URL from the original line, so only assert
  // the semantic source-type rule here; locator checks are covered above.
  assert.doesNotMatch(checkAnswer(good).map(problem => problem.rule).join(','), /source-type/);
});

test('the command exits 2 on bad usage', () => {
  assert.equal(spawnSync(process.execPath, [script], { encoding: 'utf8' }).status, 2);
});
