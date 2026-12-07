const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const test = require('node:test');

const script = path.resolve(__dirname, '..', 'scripts', 'check-dependencies.mjs');
const load = () => import(script);

const diff = `diff --git a/package.json b/package.json
--- a/package.json
+++ b/package.json
@@ -3,6 +3,9 @@
   "scripts": {
+    "test": "jest",
   },
   "dependencies": {
     "express": "^4.19.2",
+    "lodahs": "^4.17.21",
+    "body_parser": "^1.20.2",
+    "zod": "^3.23.8",
+    "@acme/internal-client": "workspace:*"
   }
diff --git a/requirements.txt b/requirements.txt
--- a/requirements.txt
+++ b/requirements.txt
@@ -1,2 +1,4 @@
 flask==3.0.3
+reqeusts==2.32.3
+python_dateutil==2.9.0
+-r dev.txt
diff --git a/go.mod b/go.mod
--- a/go.mod
+++ b/go.mod
@@ -3,3 +3,4 @@ go 1.22
 require (
+	github.com/sirupsen/logrus v1.9.3
 )
diff --git a/Cargo.toml b/Cargo.toml
--- a/Cargo.toml
+++ b/Cargo.toml
@@ -5,2 +5,3 @@
 [dependencies]
+serde_jsn = "1.0"
diff --git a/src/app.js b/src/app.js
--- a/src/app.js
+++ b/src/app.js
@@ -1 +1,2 @@
+  "lodahs": "^1.0.0",
`;

test('added dependencies are found per ecosystem; scripts and non-manifest files are not', async () => {
  const { addedDependencies } = await load();
  assert.deepEqual(addedDependencies(diff).map(d => `${d.ecosystem}:${d.name}`), [
    'npm:lodahs', 'npm:body_parser', 'npm:zod', 'npm:@acme/internal-client',
    'pypi:reqeusts', 'pypi:python_dateutil',
    'go:github.com/sirupsen/logrus',
    'cargo:serde_jsn',
  ]);
});

test('offline, near-misses of well-known names are flagged and real names pass', async () => {
  const { checkDependencies } = await load();
  const { problems } = await checkDependencies(diff);
  assert.deepEqual(problems.map(p => p.message.split(' is ')[0]), [
    'npm package lodahs', 'npm package body_parser', 'pypi package reqeusts', 'cargo package serde_jsn',
  ]);
  assert.ok(problems.every(p => p.rule === 'near-miss'));
});

test('with --registry, a missing package and a brand-new one are reported', async () => {
  const { checkDependencies } = await load();
  const now = Date.parse('2026-12-04T00:00:00Z');
  const answers = {
    'https://registry.npmjs.org/left-padding': { status: 404, body: '' },
    'https://registry.npmjs.org/fresh-pkg': { status: 200, body: JSON.stringify({ time: { created: '2026-11-30T00:00:00Z' } }) },
    'https://registry.npmjs.org/express': { status: 200, body: JSON.stringify({ time: { created: '2010-12-29T19:38:25Z' } }) },
  };
  const fetchImpl = async url => ({ status: answers[url].status, ok: answers[url].status === 200, text: async () => answers[url].body });
  const change = `+++ b/package.json\n+    "left-padding": "^1.0.0",\n+    "fresh-pkg": "1.0.0",\n+    "express": "^4.19.2"\n`;
  const { problems } = await checkDependencies(change, { registry: true, fetchImpl, now });
  assert.deepEqual(problems.map(p => p.rule), ['missing', 'new']);
});

test('the command never reaches the network without --registry, and exits 2 on bad usage', () => {
  const run = args => spawnSync(process.execPath, [script, ...args], { input: diff, encoding: 'utf8', env: { ...process.env, HTTPS_PROXY: 'http://127.0.0.1:9', HTTP_PROXY: 'http://127.0.0.1:9' } });
  const offline = run(['-']);
  assert.equal(offline.status, 1);
  assert.match(offline.stdout, /Checked 8 added dependencies offline: 4 problem\(s\)/);
  assert.equal(run([]).status, 2);
  assert.equal(run(['--unknown', '-']).status, 2);
});
