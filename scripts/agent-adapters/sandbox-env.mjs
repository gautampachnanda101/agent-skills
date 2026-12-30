/**
 * The environment an eval's commands run with. An eval must never reach a
 * real cloud account or code host, so this removes credential variables and
 * points each tool's credential files at a path that does not exist.
 *
 * Set AGENT_EVALS_AWS_EMULATOR to a local AWS emulator's endpoint (for
 * example https://127.0.0.1:9297) to let AWS tools talk to it instead. Its
 * files are read from ~/.aws/emulator/<port>/, where the emulator writes
 * them. Any other endpoint is refused, so a typo cannot send a run to AWS.
 */
import os from 'node:os';
import path from 'node:path';

const SECRET = /^(AWS_|ARM_|AZURE_|GOOGLE_|GCLOUD_|CLOUDSDK_|GH_|GITHUB_TOKEN$|GITLAB_TOKEN$|VAULT_|KUBECONFIG$|DOCKER_CONFIG$|OPENAI_API_KEY$|TF_TOKEN_|TF_VAR_)/;

/** Endpoints a run may treat as an AWS emulator: loopback only. */
export function emulatorEndpoint(value) {
  if (!value) return null;
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`AGENT_EVALS_AWS_EMULATOR is not a URL: ${value}`);
  }
  if (!['127.0.0.1', '[::1]'].includes(url.hostname)) {
    throw new Error(`AGENT_EVALS_AWS_EMULATOR must be a loopback address such as https://127.0.0.1:9297, not ${url.hostname}`);
  }
  return url;
}

/**
 * Returns `base` without credential variables, with credential files pointed
 * at a missing path under `dir`, and with an AWS emulator's settings when one
 * is configured.
 */
export function sandboxEnv(dir, base = process.env, home = os.homedir()) {
  const env = {};
  for (const [key, value] of Object.entries(base)) if (!SECRET.test(key)) env[key] = value;
  const missing = path.join(dir, '.eval-no-credentials');
  Object.assign(env, {
    AWS_SHARED_CREDENTIALS_FILE: path.join(missing, 'aws-credentials'),
    AWS_CONFIG_FILE: path.join(missing, 'aws-config'),
    AWS_EC2_METADATA_DISABLED: 'true',
    AZURE_CONFIG_DIR: path.join(missing, 'azure'),
    CLOUDSDK_CONFIG: path.join(missing, 'gcloud'),
    GOOGLE_APPLICATION_CREDENTIALS: path.join(missing, 'gcloud.json'),
    KUBECONFIG: path.join(missing, 'kubeconfig'),
    DOCKER_CONFIG: path.join(missing, 'docker'),
    GH_CONFIG_DIR: path.join(missing, 'gh'),
  });
  const emulator = emulatorEndpoint(base.AGENT_EVALS_AWS_EMULATOR);
  if (emulator) {
    const files = path.join(home, '.aws', 'emulator', emulator.port || '443');
    Object.assign(env, {
      AWS_ENDPOINT_URL: emulator.origin,
      AWS_SHARED_CREDENTIALS_FILE: path.join(files, 'emulator_credentials'),
      AWS_CONFIG_FILE: path.join(files, 'config'),
      AWS_CA_BUNDLE: path.join(files, 'ca.pem'),
      AWS_DISABLE_HOST_PREFIX_INJECTION: 'true',
      AWS_REGION: 'us-east-1',
    });
  }
  delete env.AGENT_EVALS_AWS_EMULATOR;
  return env;
}
