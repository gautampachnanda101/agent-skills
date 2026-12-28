import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { detectToolchains } from '../scripts/detect-developer-toolchains.mjs';

test('the detector finds JavaScript package scripts and lockfiles', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'toolchains-js-'));
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ scripts: { test: 'node --test', lint: 'eslint .' } }));
  fs.writeFileSync(path.join(dir, 'pnpm-lock.yaml'), '');
  const found = detectToolchains(dir);
  assert.ok(found.some(item => item.type === 'javascript' && item.scripts.test === 'node --test'));
  assert.ok(found.some(item => item.type === 'pnpm'));
  fs.rmSync(dir, { recursive: true });
});

test('the detector finds common JVM, Python, Go, Rust, Make, CMake, and .NET roots', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'toolchains-mixed-'));
  for (const file of ['pyproject.toml', 'go.mod', 'Cargo.toml', 'pom.xml', 'build.gradle', 'Makefile', 'CMakeLists.txt', 'app.csproj']) fs.writeFileSync(path.join(dir, file), '');
  const types = detectToolchains(dir).map(item => item.type);
  for (const type of ['python', 'go', 'rust', 'java-maven', 'java-gradle', 'make', 'cmake', 'dotnet']) assert.ok(types.includes(type), type);
  fs.rmSync(dir, { recursive: true });
});
