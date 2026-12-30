import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { evidenceCell, modelLabel, recordedModels, renderIndex } from '../scripts/skill-evidence.mjs';

const root = path.resolve(import.meta.dirname, '..');

test('the verified-with column names the models that hold each skill\'s recordings', () => {
  const index = fs.readFileSync(path.join(root, 'docs', 'skills', 'index.md'), 'utf8');
  assert.equal(renderIndex(index), index, 'run node scripts/skill-evidence.mjs --write');
});

test('labels and cells describe the agent, model and number of cases', () => {
  assert.equal(modelLabel({ agent: 'claude-code', model: 'opus' }), 'Claude Code / Opus 5.5');
  assert.equal(modelLabel({ agent: 'claude-code', model: 'claude-opus-5-5' }), 'Claude Code / Opus 5.5');
  assert.equal(modelLabel({ agent: 'openai', model: 'kimi-k3.1-pro:cloud' }), 'openai / kimi-k3.1-pro');
  assert.equal(modelLabel({ agent: 'openai', model: 'deepseek-v4.1-flash' }), 'openai / deepseek-v4.1-flash');
  assert.equal(evidenceCell({}), 'Unverified: no model recordings');
  assert.equal(evidenceCell({ b: 1, a: 4, c: 4 }), 'a (4 cases); c (4 cases); b (1 case)');
});

test('recordings are counted per model, and only rows after the heading change', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'evidence-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const folder = path.join(dir, 'demo', 'tests', 'agent-transcripts');
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, 'a.json'), JSON.stringify({ agent: 'openai', model: 'm1', pass_rate: { passed: 3, runs: 3 } }));
  fs.writeFileSync(path.join(folder, 'b.json'), JSON.stringify({ agent: 'openai', model: 'm1', pass_rate: { passed: 3, runs: 3 } }));
  fs.writeFileSync(path.join(folder, 'c.json'), JSON.stringify({ agent: 'claude-code', model: 'opus', pass_rate: { passed: 3, runs: 3 } }));
  assert.deepEqual(recordedModels('demo', dir), { 'openai / m1': 2, 'Claude Code / Opus 5.5': 1 });
  assert.deepEqual(recordedModels('none', dir), {});

  const text = ['| [demo](demo.md) | A | B | C | stale |', '## Levels and owners', '| [demo](demo.md) | Team | Reviewer | @owner | stale |', '| Other | row |'].join('\n');
  const out = renderIndex(text, () => 'fresh').split('\n');
  assert.equal(out[0], '| [demo](demo.md) | A | B | C | stale |');
  assert.equal(out[2], '| [demo](demo.md) | Team | Reviewer | @owner | fresh |');
  assert.equal(out[3], '| Other | row |');
  assert.throws(() => renderIndex('no heading'), /no "Levels and owners" section/);
});

test('weak and unmeasured recordings do not count as verified evidence', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'evidence-weak-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const folder = path.join(dir, 'demo', 'tests', 'agent-transcripts');
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, 'weak.json'), JSON.stringify({ agent: 'openai', model: 'm1', pass_rate: { passed: 2, runs: 3 } }));
  fs.writeFileSync(path.join(folder, 'unmeasured.json'), JSON.stringify({ agent: 'openai', model: 'm1' }));
  assert.deepEqual(recordedModels('demo', dir), {});
});

test('recordings for an older skill digest do not count as verified evidence', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'evidence-stale-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, 'demo', 'tests', 'agent-transcripts'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'demo', 'SKILL.md'), '---\nname: demo\nmetadata:\n  version: "1.0.1"\n---\n\n# Demo\n');
  fs.writeFileSync(path.join(dir, 'demo', 'tests', 'agent-transcripts', 'model.json'), JSON.stringify({
    agent: 'openai',
    model: 'm1',
    skill_version: '1.0.0',
    skill_digest: 'old-digest',
    pass_rate: { passed: 3, runs: 3 },
  }));
  assert.deepEqual(recordedModels('demo', dir), {});
});
