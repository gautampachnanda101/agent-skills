const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

// Each review skill carries its own copy of the report checker, because a skill
// is installed on its own and cannot import from another. The copies must stay
// the same except for the header comment and the skill's own verdict words.
const SKILLS = [
  'architecture-evidence-review',
  'architecture-design-review',
  'architecture-change-impact',
  'architecture-drift-review',
  'bill-of-materials-review',
  'compliance-evidence-review',
];
const root = path.resolve(__dirname, '..');

function shared(skill) {
  const text = fs.readFileSync(path.join(root, 'skills', skill, 'scripts', 'check-review-report.mjs'), 'utf8');
  const afterHeader = text.slice(text.indexOf("import { fileURLToPath } from 'node:url';"));
  return afterHeader.replace(/^const VERDICTS = .*$/m, 'const VERDICTS = <own>;').replace(/^const FAIL_VERDICT = .*$/m, 'const FAIL_VERDICT = <own>;');
}

test('the six review checkers differ only in the header and the verdict words', () => {
  const reference = shared(SKILLS[0]);
  for (const skill of SKILLS.slice(1)) assert.equal(shared(skill), reference, `${skill} has drifted from the other checkers`);
});

test('each checker names its own verdicts, with the failing one last', async () => {
  for (const skill of SKILLS) {
    const file = path.join(root, 'skills', skill, 'scripts', 'check-review-report.mjs');
    const text = fs.readFileSync(file, 'utf8');
    const verdicts = JSON.parse(/^const VERDICTS = (.*);$/m.exec(text)[1]);
    const fail = /^const FAIL_VERDICT = '(.*)';$/m.exec(text)[1];
    assert.equal(verdicts.length, 3, skill);
    assert.equal(verdicts[2], fail, `${skill}: the failing verdict is the third word`);
  }
});
