// Routing is measured with no model: every skill has prompts it must win and
// near misses that belong to a sibling, and a drop below the first
// measurement fails.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { measure, floorProblems, loadDescriptions, tokens, cosine, vectors } from '../scripts/check-routing.mjs';

const prompts = JSON.parse(fs.readFileSync(new URL('./routing-prompts.json', import.meta.url), 'utf8'));

test('every skill has prompts it must win and near misses, and the rates stay above the floor', () => {
  const result = measure(loadDescriptions(), prompts);
  assert.deepEqual(result.problems, []);
  assert.deepEqual(floorProblems(result, prompts.floor), []);
});

test('a skill with no prompts, too few prompts, or an unknown sibling is reported', () => {
  const descriptions = { alpha: 'Write widgets for the factory', beta: 'Review widgets for the factory' };
  const result = measure(descriptions, { skills: { alpha: { wins: ['write widgets'], near_misses: [{ prompt: 'review it', belongs_to: 'gamma' }] }, gone: { wins: [], near_misses: [] } } });
  assert.ok(result.problems.some(problem => /^beta: no routing prompts/.test(problem)));
  assert.ok(result.problems.some(problem => /^alpha: needs at least 4 prompts/.test(problem)));
  assert.ok(result.problems.some(problem => /^alpha: needs at least 2 near misses/.test(problem)));
  assert.ok(result.problems.some(problem => /"gamma", which is not another skill/.test(problem)));
  assert.ok(result.problems.some(problem => /^gone: has prompts but no skill/.test(problem)));
});

test('a drop in the rates fails the floor, and a missing floor is reported', () => {
  const result = { wins: { rate: 0.5 }, nearMisses: { rate: 0.5 } };
  assert.equal(floorProblems(result, { wins: 0.85, nearMisses: 0.86 }).length, 2);
  assert.equal(floorProblems({ wins: { rate: 0.9 }, nearMisses: { rate: 0.9 } }, { wins: 0.85, nearMisses: 0.86 }).length, 0);
  assert.match(floorProblems(result, undefined)[0], /no floor/);
});

test('similar descriptions rank close, and unrelated ones do not', () => {
  const docs = ['review terraform plans for data loss', 'write terraform modules for storage', 'draft release notes for users'];
  const { docs: v } = vectors(docs);
  assert.ok(cosine(v[0], v[1]) > cosine(v[0], v[2]));
  assert.deepEqual(tokens('The reviews of PRs'), ['review', 'pr']);
});

test('a near miss that ranks the skill first is counted as missed', () => {
  const descriptions = { alpha: 'review spreadsheets carefully', beta: 'draft poems about rivers' };
  const result = measure(descriptions, { skills: { alpha: { wins: ['a', 'b', 'c', 'd'], near_misses: [{ prompt: 'review spreadsheets', belongs_to: 'beta' }, { prompt: 'x', belongs_to: 'beta' }] } } });
  assert.ok(result.missed.some(item => item.kind === 'near miss' && item.wanted === 'beta'));
});

test('data retention routes to schema, and workflow audit routes to CI review', () => {
  const descriptions = loadDescriptions();
  assert.match(descriptions['schema-modeler'], /\b(retention|deletion)\b/i);
  const result = measure(descriptions, {
    skills: {
      'schema-modeler': {
        wins: ['Document data retention and deletion constraints', 'a', 'b', 'c'],
        near_misses: [],
      },
      'ci-workflow-review': {
        wins: ['Audit the deploy job in this GitHub Actions workflow', 'a', 'b', 'c'],
        near_misses: [],
      },
    },
  });
  assert.ok(!result.missed.some(item => item.prompt === 'Document data retention and deletion constraints'));
  assert.ok(!result.missed.some(item => item.prompt === 'Audit the deploy job in this GitHub Actions workflow'));
});
