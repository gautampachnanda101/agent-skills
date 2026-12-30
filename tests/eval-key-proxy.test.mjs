import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { refuse, startProxy, upstreamHeaders } from '../scripts/eval-key-proxy.mjs';

// Placeholder values, built at run time.
const key = ['real', 'key', 'placeholder'].join('-');
const token = 'proxy-token-placeholder';
const listening = server => new Promise(resolve => server.listening ? resolve() : server.on('listening', resolve));
const ask = (port, { method = 'POST', path = '/v1/chat/completions', auth = `Bearer ${token}` } = {}) => new Promise((resolve, reject) => {
  const req = http.request({ host: '127.0.0.1', port, method, path, headers: { authorization: auth, 'content-type': 'application/json' } }, res => {
    let body = '';
    res.on('data', chunk => (body += chunk)).on('end', () => resolve({ status: res.statusCode, body }));
  });
  req.on('error', reject);
  req.end('{"model":"m"}');
});

test('the proxy refuses other methods, other paths and a wrong token', () => {
  assert.equal(refuse({ method: 'DELETE', url: '/v1/x', headers: {} }, token)[0], 405);
  assert.equal(refuse({ method: 'GET', url: '/admin', headers: {} }, token)[0], 404);
  assert.equal(refuse({ method: 'POST', url: '/v1/x', headers: { authorization: 'Bearer nope' } }, token)[0], 401);
  assert.equal(refuse({ method: 'POST', url: '/v1/x', headers: { authorization: `Bearer ${token}` } }, token), null);
});

test('the real key replaces the proxy token upstream', () => {
  const out = upstreamHeaders({ host: 'h', authorization: `Bearer ${token}`, 'content-type': 'application/json' }, key);
  assert.equal(out.authorization, `Bearer ${key}`);
  assert.equal(out.host, undefined);
  assert.equal(out['content-type'], 'application/json');
});

test('the proxy forwards an allowed request with the key, and never returns the key', async t => {
  let seen;
  const upstream = http.createServer((req, res) => {
    seen = { auth: req.headers.authorization, url: req.url };
    res.writeHead(200, { 'content-type': 'application/json' }).end('{"ok":true}');
  }).listen(0, '127.0.0.1');
  await listening(upstream);
  t.after(() => upstream.close());
  const logs = [];
  const { server, stop } = startProxy({ key, token, port: 0, upstream: `http://127.0.0.1:${upstream.address().port}`, log: line => logs.push(line) });
  await listening(server);
  t.after(() => stop('test'));
  const port = server.address().port;
  const ok = await ask(port);
  assert.equal(ok.status, 200);
  assert.equal(seen.auth, `Bearer ${key}`);
  assert.equal(seen.url, '/v1/chat/completions');
  assert.doesNotMatch(ok.body, new RegExp(key));
  assert.equal((await ask(port, { auth: 'Bearer wrong' })).status, 401);
  assert.equal((await ask(port, { path: '/v2/x' })).status, 404);
  assert.ok(logs.every(line => !line.includes(key)), 'logs never hold the key');
});

test('the proxy will not start without a key', () => {
  assert.throws(() => startProxy({ key: '', token, port: 0 }), /OPENAI_API_KEY is not set/);
});
