#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const [source, destination] = process.argv.slice(2);
const secret = process.env.OPENAI_API_KEY;
if (!source || !destination || !secret) {
  console.error('Usage: OPENAI_API_KEY=<credential> node scripts/sanitize-eval-diagnostics.mjs <source> <destination>');
  process.exit(2);
}
const secrets = [...new Set([secret, JSON.stringify(secret).slice(1, -1)])].sort((a, b) => b.length - a.length);

function sanitize(value) {
  if (typeof value === 'string') return secrets.reduce((text, item) => text.replaceAll(item, '[REDACTED]'), value);
  if (Array.isArray(value)) return value.map(sanitize);
  if (value && typeof value === 'object') {
    const result = {};
    for (const [key, item] of Object.entries(value)) {
      const cleanKey = sanitize(key);
      if (Object.hasOwn(result, cleanKey)) throw new Error('redacted diagnostic keys collide');
      Object.defineProperty(result, cleanKey, { value: sanitize(item), enumerable: true });
    }
    return result;
  }
  return value;
}

function parse(text) {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('invalid diagnostic JSON; refusing to upload');
  }
}

const files = fs.readdirSync(source).filter(file => file.endsWith('.json') || file.endsWith('.log'));
if (!files.some(file => file.endsWith('.json'))) throw new Error('no diagnostic JSON files found');
fs.mkdirSync(destination, { recursive: true });
for (const file of files) {
  const text = fs.readFileSync(path.join(source, file), 'utf8');
  const clean = file.endsWith('.json')
    ? JSON.stringify(sanitize(parse(text)), null, 2) + '\n'
    : text.split('\n').filter(Boolean).map(line => JSON.stringify(sanitize(parse(line)))).join('\n') + (text ? '\n' : '');
  fs.writeFileSync(path.join(destination, file), clean);
}
console.log(`Prepared ${files.length} sanitized diagnostic file(s).`);
