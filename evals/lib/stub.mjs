// Sequential, scripted OpenAI-compatible stub for flm evals.
// Env: STUB_PORT, STUB_SCRIPT (path to scenario.json with `responses`),
// STUB_REQUESTS (path where every chat request body is appended as JSONL).
import http from 'node:http';
import fs from 'node:fs';

const port = Number(process.env.STUB_PORT || '8791');
const scriptPath = process.env.STUB_SCRIPT;
const requestsPath = process.env.STUB_REQUESTS;
const script = JSON.parse(fs.readFileSync(scriptPath, 'utf8'));
const responses = Array.isArray(script.responses) ? script.responses : [];
let n = 0;

function send(res, code, payload) {
  const body = typeof payload === 'string' ? payload : JSON.stringify(payload);
  res.writeHead(code, { 'content-type': 'application/json', 'connection': 'close' });
  res.end(body);
}

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url.startsWith('/v1/models')) {
    return send(res, 200, {
      data: [{ id: 'eval-model', execution_status: 'ready', supported_parameters: ['tools'] }],
    });
  }
  if (req.method === 'POST' && req.url.startsWith('/v1/chat/completions')) {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      n += 1;
      try { fs.appendFileSync(requestsPath, raw + '\n'); } catch { /* best effort */ }
      const step = responses[Math.min(n - 1, responses.length - 1)] || { type: 'final', content: '' };
      const message = step.type === 'tool_calls'
        ? {
            role: 'assistant',
            content: null,
            tool_calls: (step.calls || []).map((c, i) => ({
              id: `call_${n}_${i}`,
              type: 'function',
              function: { name: c.name, arguments: JSON.stringify(c.arguments || {}) },
            })),
          }
        : { role: 'assistant', content: step.content || '' };
      send(res, 200, {
        id: `chatcmpl-eval-${n}`,
        object: 'chat.completion',
        model: 'eval-model',
        choices: [{
          index: 0,
          finish_reason: step.type === 'tool_calls' ? 'tool_calls' : 'stop',
          message,
        }],
        usage: { prompt_tokens: 12, completion_tokens: 6, total_tokens: 18 },
      });
    });
    return;
  }
  send(res, 404, { error: { message: 'not found' } });
});

server.listen(port, '127.0.0.1', () => {
  process.stdout.write(`eval-stub ready on 127.0.0.1:${port}\n`);
});
