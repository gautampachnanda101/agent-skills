#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function detectToolchains(rootDir) {
  const found = [];
  const exists = file => fs.existsSync(path.join(rootDir, file));
  const pkgFile = path.join(rootDir, 'package.json');
  if (exists('package.json')) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
      found.push({ type: 'javascript', files: ['package.json'], scripts: pkg.scripts ?? {} });
    } catch {
      found.push({ type: 'javascript', files: ['package.json'], scripts: {} });
    }
  }
  if (exists('pnpm-lock.yaml')) found.push({ type: 'pnpm', files: ['pnpm-lock.yaml'], commands: ['pnpm'] });
  if (exists('yarn.lock')) found.push({ type: 'yarn', files: ['yarn.lock'], commands: ['yarn'] });
  if (exists('package-lock.json')) found.push({ type: 'npm', files: ['package-lock.json'], commands: ['npm'] });
  if (exists('pyproject.toml') || exists('requirements.txt') || exists('pytest.ini')) {
    found.push({ type: 'python', files: ['pyproject.toml', 'requirements.txt', 'pytest.ini'].filter(exists), commands: ['python3', 'pytest'] });
  }
  if (exists('go.mod')) found.push({ type: 'go', files: ['go.mod'], commands: ['go'] });
  if (exists('Cargo.toml')) found.push({ type: 'rust', files: ['Cargo.toml'], commands: ['cargo'] });
  if (exists('pom.xml') || exists('maven-wrapper.properties')) {
    found.push({ type: 'java-maven', files: ['pom.xml', 'maven-wrapper.properties'].filter(exists), commands: ['mvn', 'mvnw'] });
  }
  if (exists('build.gradle') || exists('build.gradle.kts') || exists('gradlew')) {
    found.push({ type: 'java-gradle', files: ['build.gradle', 'build.gradle.kts', 'gradlew'].filter(exists), commands: ['gradle', 'gradlew'] });
  }
  if (exists('Makefile')) found.push({ type: 'make', files: ['Makefile'], commands: ['make'] });
  if (exists('CMakeLists.txt')) found.push({ type: 'cmake', files: ['CMakeLists.txt'], commands: ['cmake'] });
  if (fs.readdirSync(rootDir).some(file => /\.sln$|\.csproj$|\.fsproj$/.test(file))) {
    found.push({ type: 'dotnet', files: fs.readdirSync(rootDir).filter(file => /\.sln$|\.csproj$|\.fsproj$/.test(file)), commands: ['dotnet'] });
  }
  return found;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  console.log(JSON.stringify(detectToolchains(process.cwd()), null, 2));
}
