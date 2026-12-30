import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { chat, chatWithRetry, DROPPED, joinStream, streaming } from '../scripts/agent-adapters/openai.mjs';

const sse = chunks => chunks.map(c => `data: ${typeof c === 'string' ? c : JSON.stringify(c)}\n\n`).join('');
const delta = (d, extra = {}) => ({ choices: [{ index: 0, delta: d, ...extra }] });

test('a streamed reply is rebuilt into one message, with tool calls sent in pieces', () => {
  const text = sse([
    delta({ role: 'assistant', reasoning: 'Read the ' }),
    delta({ reasoning: 'request first.' }),
    delta({ tool_calls: [{ index: 0, id: 'call_1', type: 'function', function: { name: 'read_', arguments: '{"pa' } }] }),
    delta({ tool_calls: [{ index: 0, function: { name: 'file', arguments: 'th":"a.md"}' } }] }),
    delta({ tool_calls: [{ index: 1, id: 'call_2', function: { name: 'search', arguments: '{}' } }] }),
    delta({}, { finish_reason: 'tool_calls' }),
    { choices: [], usage: { total_tokens: 42 } },
    '[DONE]',
  ]);
  const { choices, usage } = joinStream(text);
  const message = choices[0].message;
  assert.equal(message.reasoning, 'Read the request first.');
  assert.deepEqual(message.tool_calls.map(c => [c.id, c.function.name, c.function.arguments]), [
    ['call_1', 'read_file', '{"path":"a.md"}'],
    ['call_2', 'search', '{}'],
  ]);
  assert.equal(usage.total_tokens, 42);
});

test('streamed content is joined, and a stream cut short counts as a dropped connection', () => {
  const done = joinStream(sse([delta({ content: 'Verdict: ' }), delta({ content: 'ready' }), '[DONE]']));
  assert.equal(done.choices[0].message.content, 'Verdict: ready');
  assert.equal(done.choices[0].message.tool_calls, undefined);
  assert.throws(() => joinStream(sse([delta({ content: 'Verdict: ' })])), error => DROPPED.test(error.message));
  assert.throws(() => joinStream(sse([{ error: { message: 'overloaded' } }])), /stream error/);
});

test('streaming is off unless AGENT_EVALS_STREAM=1', () => {
  assert.equal(streaming({}), false);
  assert.equal(streaming({ AGENT_EVALS_STREAM: '1' }), true);
  assert.equal(streaming({ AGENT_EVALS_STREAM: 'yes' }), false);
});

test('chat asks the server to stream and reads the events', async t => {
  let body;
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', c => (raw += c)).on('end', () => {
      body = JSON.parse(raw);
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      res.write(sse([delta({ content: 'hel' })]));
      setTimeout(() => res.end(sse([delta({ content: 'lo' }, { finish_reason: 'stop' }), '[DONE]'])), 20);
    });
  }).listen(0, '127.0.0.1');
  await new Promise(r => server.on('listening', r));
  t.after(() => server.close());
  const reply = await chat(`http://127.0.0.1:${server.address().port}/v1`, { model: 'm', messages: [] }, 10_000, true);
  assert.equal(body.stream, true);
  assert.equal(reply.choices[0].message.content, 'hello');
});

test('a daemon that reports an unexpected EOF is retried like a dropped connection', async () => {
  let calls = 0;
  const request = async () => {
    calls++;
    if (calls === 1) throw new Error('HTTP 502: {"error":"Post \\"https://example.invalid/v1/chat/completions\\": unexpected EOF"}');
    return { ok: true };
  };
  assert.deepEqual(await chatWithRetry('http://x', {}, { request, wait: async () => {} }), { ok: true });
  assert.equal(calls, 2);
});
