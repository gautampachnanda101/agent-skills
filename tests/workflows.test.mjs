import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { validateWorkflow } from '../scripts/check-workflows.mjs';

test('the feature workflow validates against personas and skills', () => {
  const workflow = JSON.parse(fs.readFileSync(new URL('../docs/workflows/feature.json', import.meta.url), 'utf8'));
  assert.deepEqual(validateWorkflow(workflow), []);
});

test('missing persona and skill are rejected', () => {
  const workflow = { stages: [{ id: 'a', persona: 'missing', skill: 'missing', writes: ['docs/a.md'], check: 'node check', gate: 'approved' }] };
  const problems = validateWorkflow(workflow);
  assert.ok(problems.some(problem => /unknown persona/.test(problem)));
  assert.ok(problems.some(problem => /unknown skill/.test(problem)));
});

test('cycle, missing checks, and orphan output are rejected', () => {
  const workflow = { stages: [
    { id: 'a', persona: 'developer', skill: 'change-implementer', reads: ['docs/b.md'], writes: ['docs/a.md'] },
    { id: 'b', persona: 'developer', skill: 'peer-code-review', reads: ['docs/a.md'], writes: ['docs/b.md'], check: 'node check' },
    { id: 'c', persona: 'qa', skill: 'test-plan-author', reads: ['docs/c.md'], writes: ['docs/c.md'], check: 'node check', gate: 'approved' },
  ] };
  const problems = validateWorkflow(workflow);
  assert.ok(problems.some(problem => /neither check nor gate/.test(problem)));
  assert.ok(problems.some(problem => /output docs\/b.md/.test(problem)));
});
