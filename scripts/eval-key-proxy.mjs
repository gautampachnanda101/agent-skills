#!/usr/bin/env node
/**
 * A local proxy that holds the Ollama Cloud key, so eval runs can use the
 * hosted API without seeing the key or asking for an authenticator code.
 *
 * Start it with scripts/eval-key-proxy.sh, which gets the key from vaultx
 * once. The proxy:
 * - listens on 127.0.0.1 only;
 * - forwards only /v1/ requests, only to https://ollama.com;
 * - accepts only requests that carry its own random token as the bearer
 *   token, and swaps in the real key upstream;
 * - writes the token to a file only this user can read;
 * - stops after it has been idle, or after its maximum lifetime.
 *
 * Point a run at it: OPENAI_API_KEY="$(cat <token file>)" and
 * --base-url http://127.0.0.1:<port>/v1.
 *
 * Usage: OPENAI_API_KEY=... node scripts/eval-key-proxy.mjs [--port 11435]
 *        [--token-file <path>] [--idle-minutes 60] [--max-hours 8]
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const UPSTREAM = 'https://ollama.com';

/** Checks a request against the proxy's rules; returns an error or null. */
export function refuse(req, token) {
  if (!['GET', 'POST'].includes(req.method)) return [405, 'only GET and POST are forwarded'];
  if (!String(req.url).startsWith('/v1/')) return [404, 'only /v1/ paths are forwarded'];
  const given = Buffer.from(String(req.headers.authorization ?? ''));
  const wanted = Buffer.from(`Bearer ${token}`);
  if (given.length !== wanted.length || !crypto.timingSafeEqual(given, wanted)) return [401, 'missing or wrong proxy token'];
  return null;
}

/** Headers sent upstream: the caller's, with the real key and no hop headers. */
export function upstreamHeaders(headers, key) {
  const out = {};
  for (const [name, value] of Object.entries(headers)) {
    if (!['host', 'authorization', 'connection', 'proxy-authorization', 'content-length'].includes(name)) out[name] = value;
  }
  if (headers['content-length']) out['content-length'] = headers['content-length'];
  out.authorization = `Bearer ${key}`;
  return out;
}

export function startProxy({ key, token, port = 11435, idleMinutes = 60, maxHours = 8, upstream = UPSTREAM, log = console.log }) {
  if (!key) throw new Error('OPENAI_API_KEY is not set; start the proxy with scripts/eval-key-proxy.sh');
  const target = new URL(upstream);
  const client = target.protocol === 'https:' ? https : http;
  let idle;
  const server = http.createServer((req, res) => {
    clearTimeout(idle);
    idle = setTimeout(() => stop('idle'), idleMinutes * 60_000);
    const no = refuse(req, token);
    if (no) {
      res.writeHead(no[0], { 'content-type': 'text/plain' }).end(`${no[1]}\n`);
      log(`${req.method} ${req.url} -> ${no[0]} (refused)`);
      return;
    }
    const out = client.request(new URL(req.url, target), { method: req.method, headers: upstreamHeaders(req.headers, key) }, up => {
      res.writeHead(up.statusCode ?? 502, up.headers);
      up.pipe(res);
      log(`${req.method} ${req.url} -> ${up.statusCode}`);
    });
    out.on('error', error => {
      if (!res.headersSent) res.writeHead(502, { 'content-type': 'text/plain' });
      res.end(`upstream error: ${error.message}\n`);
      log(`${req.method} ${req.url} -> 502 (${error.message})`);
    });
    req.pipe(out);
  });
  const lifetime = setTimeout(() => stop('maximum lifetime reached'), maxHours * 3_600_000);
  function stop(why) {
    clearTimeout(idle);
    clearTimeout(lifetime);
    log(`eval-key-proxy: stopping (${why})`);
    server.close();
    server.closeAllConnections?.();
  }
  idle = setTimeout(() => stop('idle'), idleMinutes * 60_000);
  server.listen(port, '127.0.0.1');
  return { server, stop };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const option = (name, fallback) => {
    const i = process.argv.indexOf(name);
    return i > -1 ? process.argv[i + 1] : fallback;
  };
  const number = (name, fallback) => {
    const value = Number(option(name, fallback));
    if (!Number.isFinite(value) || value <= 0) {
      console.error(`eval-key-proxy: ${name} must be a positive number`);
      process.exit(2);
    }
    return value;
  };
  const port = number('--port', '11435');
  const tokenFile = path.resolve(option('--token-file', path.join('.eval-results', 'proxy-token')));
  const token = crypto.randomBytes(24).toString('hex');
  fs.mkdirSync(path.dirname(tokenFile), { recursive: true });
  fs.writeFileSync(tokenFile, `${token}\n`, { mode: 0o600 });
  fs.chmodSync(tokenFile, 0o600);
  const { server, stop } = startProxy({
    key: process.env.OPENAI_API_KEY, token, port,
    idleMinutes: number('--idle-minutes', '60'), maxHours: number('--max-hours', '8'),
  });
  server.on('listening', () => {
    console.log(`eval-key-proxy: listening on http://127.0.0.1:${port}/v1, forwarding to ${UPSTREAM}`);
    console.log(`eval-key-proxy: token in ${tokenFile} (readable by this user only). Ctrl-C stops it.`);
  });
  server.on('error', error => {
    console.error(`eval-key-proxy: ${error.message}`);
    process.exit(1);
  });
  server.on('close', () => {
    fs.rmSync(tokenFile, { force: true });
    process.exit(0);
  });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => stop(signal));
}
