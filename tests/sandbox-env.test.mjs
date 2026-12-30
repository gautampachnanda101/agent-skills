import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { emulatorEndpoint, sandboxEnv } from '../scripts/agent-adapters/sandbox-env.mjs';
import { execute } from '../scripts/agent-adapters/openai.mjs';

// Placeholder values, built at run time so no file holds a credential-shaped string.
const fake = (...parts) => parts.join('');

test('eval commands get no cloud or code-host credentials', () => {
  const base = {
    PATH: '/bin', HOME: '/home/me', LANG: 'C',
    AWS_ACCESS_KEY_ID: fake('AK', 'IA-placeholder'), AWS_PROFILE: 'work', ARM_CLIENT_SECRET: 'x',
    GOOGLE_APPLICATION_CREDENTIALS: '/home/me/key.json', GH_TOKEN: 'x', GITHUB_TOKEN: 'x',
    OPENAI_API_KEY: 'x', TF_TOKEN_app_terraform_io: 'x', VAULT_TOKEN: 'x',
  };
  const env = sandboxEnv('/work/case', base);
  for (const key of ['AWS_ACCESS_KEY_ID', 'AWS_PROFILE', 'ARM_CLIENT_SECRET', 'GH_TOKEN', 'GITHUB_TOKEN', 'OPENAI_API_KEY', 'TF_TOKEN_app_terraform_io', 'VAULT_TOKEN']) {
    assert.equal(env[key], undefined, key);
  }
  assert.equal(env.PATH, '/bin');
  assert.equal(env.HOME, '/home/me');
  assert.equal(env.AWS_EC2_METADATA_DISABLED, 'true');
  for (const key of ['AWS_SHARED_CREDENTIALS_FILE', 'AWS_CONFIG_FILE', 'GOOGLE_APPLICATION_CREDENTIALS', 'KUBECONFIG', 'AZURE_CONFIG_DIR', 'CLOUDSDK_CONFIG', 'DOCKER_CONFIG', 'GH_CONFIG_DIR']) {
    assert.ok(env[key].startsWith(path.join('/work/case', '.eval-no-credentials')), key);
  }
});

test('an AWS emulator is used only at a loopback address', () => {
  const env = sandboxEnv('/work/case', { AGENT_EVALS_AWS_EMULATOR: 'https://127.0.0.1:9297', AWS_PROFILE: 'work' }, '/home/me');
  assert.equal(env.AWS_ENDPOINT_URL, 'https://127.0.0.1:9297');
  assert.equal(env.AWS_SHARED_CREDENTIALS_FILE, '/home/me/.aws/emulator/9297/emulator_credentials');
  assert.equal(env.AWS_CA_BUNDLE, '/home/me/.aws/emulator/9297/ca.pem');
  assert.equal(env.AWS_PROFILE, undefined);
  assert.equal(env.AGENT_EVALS_AWS_EMULATOR, undefined);
  assert.equal(emulatorEndpoint(undefined), null);
  assert.throws(() => emulatorEndpoint('https://s3.amazonaws.com'), /loopback/);
  assert.throws(() => emulatorEndpoint('https://localhost.example.com:9297'), /loopback/);
  assert.throws(() => emulatorEndpoint('not a url'), /not a URL/);
});

test('the built-in agent runs commands without the caller\'s credentials', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sandbox-env-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const saved = process.env.AWS_PROFILE;
  process.env.AWS_PROFILE = 'work';
  t.after(() => (saved === undefined ? delete process.env.AWS_PROFILE : (process.env.AWS_PROFILE = saved)));
  const [, output] = execute(dir, { run: ['env'] }, 'run_command', { command: 'env' });
  assert.doesNotMatch(output, /^AWS_PROFILE=/m);
  assert.match(output, /^AWS_EC2_METADATA_DISABLED=true$/m);
  assert.match(output, /^AWS_SHARED_CREDENTIALS_FILE=.*\.eval-no-credentials/m);
});
