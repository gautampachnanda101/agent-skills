import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { AGENT_PLUGIN_SCHEMA, checkRepository, manifestsFrom, validateAgentPlugin, validateGeminiExtension, validateSkillsLayout } from '../scripts/plugin-manifests.mjs';

const root = path.resolve(import.meta.dirname, '..');
const claude = JSON.parse(fs.readFileSync(path.join(root, '.claude-plugin', 'plugin.json'), 'utf8'));

test('the committed manifests are what the Claude manifest generates, and the layout holds', () => {
  assert.deepEqual(checkRepository(root), []);
});

test('the generated manifests carry only the fields their formats allow', () => {
  const { 'plugin.json': agent, 'gemini-extension.json': gemini } = manifestsFrom(claude);
  assert.equal(agent.$schema, AGENT_PLUGIN_SCHEMA);
  assert.deepEqual(Object.keys(agent).filter(key => ['displayName', 'documentationUrl', 'supportUrl'].includes(key)), []);
  assert.deepEqual(validateAgentPlugin(agent), []);
  assert.deepEqual(Object.keys(gemini).sort(), ['description', 'name', 'version']);
  assert.deepEqual(validateGeminiExtension(gemini), []);
  assert.equal(agent.version, claude.version);
  assert.equal(gemini.version, claude.version);
});

test('plugin names follow the specification\'s examples', () => {
  const named = name => validateAgentPlugin({ $schema: AGENT_PLUGIN_SCHEMA, name });
  for (const valid of ['my-plugin', 'acme.tools', 'lint3r', 'a', 'a'.repeat(64)]) assert.deepEqual(named(valid), [], valid);
  for (const invalid of ['My-Plugin', '-start', 'end-', 'has--double', 'too.many..dots', '', 'a'.repeat(65), 'has space']) {
    assert.match(named(invalid).join(' '), /name/, `"${invalid}" should be rejected`);
  }
});

test('the Agent Plugins validator rejects each kind of fault', () => {
  const base = { $schema: AGENT_PLUGIN_SCHEMA, name: 'demo' };
  assert.deepEqual(validateAgentPlugin(base), []);
  const cases = [
    [{ name: 'demo' }, /\$schema must be/],
    [{ ...base, $schema: 'https://agent-plugins.org/schemas/9.9.9/plugin.schema.json' }, /\$schema must be/],
    [{ $schema: AGENT_PLUGIN_SCHEMA }, /name is required/],
    [{ ...base, displayName: 'Demo' }, /unknown top-level field "displayName"/],
    [{ ...base, version: 3 }, /version must be a string/],
    [{ ...base, keywords: 'a' }, /keywords must be an array of strings/],
    [{ ...base, keywords: ['a', 2] }, /keywords must be an array of strings/],
    [{ ...base, author: 'me' }, /author must be an object/],
    [{ ...base, author: { name: 'me', twitter: 'x' } }, /author\.twitter is not allowed/],
    [{ ...base, author: { name: 3 } }, /author\.name must be a string/],
    [{ ...base, extensions: [] }, /extensions must be an object/],
    [[], /JSON object/],
  ];
  for (const [manifest, pattern] of cases) assert.match(validateAgentPlugin(manifest).join('; '), pattern);
});

test('the Gemini validator needs a dashed lowercase name, a version, and a description', () => {
  assert.deepEqual(validateGeminiExtension({ name: 'agent-skills', version: '1.0.0', description: 'd' }), []);
  assert.match(validateGeminiExtension({ name: 'Agent_Skills', version: '1', description: 'd' }).join(), /name must be lowercase/);
  assert.match(validateGeminiExtension({ name: 'a', description: 'd' }).join(), /version is required/);
  assert.match(validateGeminiExtension({ name: 'a', version: '1' }).join(), /description is required/);
});

test('the layout check finds a skill with no SKILL.md, and a link that leaves the plugin', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-layout-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  assert.deepEqual(validateSkillsLayout(dir), ['skills/ must be a directory']);
  fs.mkdirSync(path.join(dir, 'skills', 'good'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'skills', 'good', 'SKILL.md'), '---\nname: good\n---\n');
  assert.deepEqual(validateSkillsLayout(dir), []);

  fs.mkdirSync(path.join(dir, 'skills', 'empty'));
  assert.deepEqual(validateSkillsLayout(dir), ['skills/empty has no regular SKILL.md file']);
  fs.rmdirSync(path.join(dir, 'skills', 'empty'));

  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-outside-'));
  t.after(() => fs.rmSync(outside, { recursive: true, force: true }));
  fs.symlinkSync(outside, path.join(dir, 'skills', 'good', 'link'));
  assert.match(validateSkillsLayout(dir).join(), /skills\/good\/link is a symbolic link that leaves the plugin/);
});

test('a manifest that drifts from the Claude manifest is reported with the fix', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-drift-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, '.claude-plugin'));
  fs.mkdirSync(path.join(dir, 'skills', 'demo'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'skills', 'demo', 'SKILL.md'), '---\nname: demo\n---\n');
  fs.writeFileSync(path.join(dir, '.claude-plugin', 'plugin.json'), JSON.stringify({ name: 'demo', version: '2.0.0', description: 'd' }));
  const generated = manifestsFrom({ name: 'demo', version: '1.0.0', description: 'd' });
  for (const [file, object] of Object.entries(generated)) fs.writeFileSync(path.join(dir, file), JSON.stringify(object, null, 2) + '\n');
  const problems = checkRepository(dir);
  assert.deepEqual(problems, [
    'plugin.json differs from what .claude-plugin/plugin.json generates',
    'gemini-extension.json differs from what .claude-plugin/plugin.json generates',
  ]);
});
