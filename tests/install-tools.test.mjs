import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import crypto from 'node:crypto';
import { expand, installTool, installTools, loadTools, missingTools, parseChecksums, pinTools, platformKey, requiredTools, toolStatus } from '../scripts/install-tools.mjs';

const sha = text => crypto.createHash('sha256').update(text).digest('hex');
const sandbox = t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'install-tools-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return { dir, paths: { bin: path.join(dir, '.tools', 'bin'), state: path.join(dir, '.tools', 'installed.json') } };
};
const spec = (version, content, key = 'linux_amd64') => ({
  version, binary: 'demo', archive: 'demo_{version}_{os}_{arch}.zip', url: 'https://example.test/{version}/demo_{os}_{arch}.zip', sha256: { [key]: sha(content) },
});
const seams = (content, calls = []) => ({
  key: 'linux_amd64',
  download: async (url, dest) => { calls.push(url); fs.writeFileSync(dest, content); },
  unzip: (archive, member, dest) => fs.writeFileSync(path.join(dest, member), `binary for ${path.basename(archive)}`),
});

test('platforms map to the publishers\' names and unsupported ones are refused', () => {
  assert.equal(platformKey('darwin', 'arm64'), 'darwin_arm64');
  assert.equal(platformKey('linux', 'x64'), 'linux_amd64');
  assert.throws(() => platformKey('win32', 'x64'), /unsupported platform win32\/x64/);
  assert.throws(() => platformKey('linux', 'ia32'), /unsupported platform/);
  assert.equal(expand('t_{version}_{os}_{arch}.zip', '1.2.3', 'darwin_arm64'), 't_1.2.3_darwin_arm64.zip');
});

test('checksum files in both publishers\' formats are parsed', () => {
  const a = 'a'.repeat(64);
  const b = 'B'.repeat(64);
  assert.deepEqual(parseChecksums(`${a}  terraform_1.0.0_linux_amd64.zip\n${b} *tflint_linux_amd64.zip\nnot a checksum line\n`), {
    'terraform_1.0.0_linux_amd64.zip': a, 'tflint_linux_amd64.zip': b.toLowerCase(),
  });
});

test('cases need the tools their allowed commands run, and no others', () => {
  const tools = loadTools();
  assert.deepEqual(requiredTools(['infrastructure-change-author#add-bucket']), ['terraform']);
  assert.deepEqual(requiredTools(['infrastructure-change-review#review-change']), ['terraform', 'tflint']);
  assert.deepEqual(requiredTools(['peer-code-review#review-commit']), []);
  assert.deepEqual(requiredTools(['infrastructure-change-author#add-bucket', 'infrastructure-change-review#review-change']), ['terraform', 'tflint']);
  assert.ok(tools.terraform.archive.includes('{os}') && tools.tflint.checksums_url.startsWith('https://'));
});

test('a tool installs only after its checksum matches, and a second install is skipped', async t => {
  const { paths } = sandbox(t);
  const calls = [];
  await installTool('demo', spec('1.0.0', 'archive-bytes'), { ...seams('archive-bytes', calls), paths });
  const bin = path.join(paths.bin, 'demo');
  assert.equal(fs.readFileSync(bin, 'utf8'), 'binary for demo_1.0.0_linux_amd64.zip');
  assert.equal(fs.statSync(bin).mode & 0o111, 0o111);
  assert.equal(toolStatus('demo', spec('1.0.0', 'archive-bytes'), paths), 'ok');
  assert.equal(toolStatus('demo', spec('2.0.0', 'x'), paths), 'wrong version');

  const tools = { demo: spec('1.0.0', 'archive-bytes') };
  assert.deepEqual(await installTools(['demo'], { tools, paths, ...seams('archive-bytes', calls) }), []);
  assert.equal(calls.length, 1);
  const upgraded = { demo: spec('2.0.0', 'new-bytes') };
  assert.deepEqual(await installTools(['demo'], { tools: upgraded, paths, ...seams('new-bytes', calls) }), ['demo']);
  assert.equal(calls.length, 2);
  assert.equal(JSON.parse(fs.readFileSync(paths.state, 'utf8')).demo.version, '2.0.0');
});

test('a checksum mismatch installs nothing, and an unpinned platform points to --pin', async t => {
  const { paths } = sandbox(t);
  await assert.rejects(installTool('demo', spec('1.0.0', 'expected'), { ...seams('tampered'), paths }), /checksum mismatch/);
  assert.equal(fs.existsSync(path.join(paths.bin, 'demo')), false);
  assert.equal(fs.existsSync(paths.state), false);
  await assert.rejects(installTool('demo', { ...spec('1.0.0', 'x'), sha256: {} }, { ...seams('x'), paths }), /no pinned checksum for linux_amd64; run: node scripts\/install-tools\.mjs --pin/);
  await assert.rejects(installTool('demo', spec('1.0.0', 'ok'), { ...seams('ok'), unzip: () => {}, paths }), /did not contain demo/);
});

test('missing tools lists what a case needs that is not installed at the pinned version', t => {
  const { paths } = sandbox(t);
  const missing = missingTools(['infrastructure-change-review#review-change'], loadTools(), paths);
  assert.deepEqual(missing.map(entry => [entry.name, entry.status]), [['terraform', 'missing'], ['tflint', 'missing']]);
  assert.deepEqual(missingTools(['peer-code-review#review-commit'], loadTools(), paths), []);
});

test('pinning fills every supported platform from the checksum file and refuses gaps', async t => {
  const { dir } = sandbox(t);
  const file = path.join(dir, 'tools.json');
  const write = tools => fs.writeFileSync(file, JSON.stringify({ tools }));
  const demo = { version: '1.0.0', binary: 'demo', archive: 'demo_{os}_{arch}.zip', url: 'https://example.test/{os}', checksums_url: 'https://example.test/sums', sha256: {} };
  write({ demo });
  const keys = ['darwin_amd64', 'darwin_arm64', 'linux_amd64', 'linux_arm64'];
  const sums = keys.map((key, index) => `${String(index).repeat(64)}  demo_${key}.zip`).join('\n');
  const pinned = await pinTools(file, async url => { assert.equal(url, 'https://example.test/sums'); return sums; });
  assert.deepEqual(pinned.demo.sha256, Object.fromEntries(keys.map((key, index) => [key, String(index).repeat(64)])));
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')).tools.demo.sha256, pinned.demo.sha256);

  write({ demo });
  await assert.rejects(pinTools(file, async () => sums.split('\n').slice(1).join('\n')), /no checksum for demo_darwin_amd64\.zip/);
});
