#!/usr/bin/env node
// Minimal Streamable-HTTP MCP echo server for flm evals.
// POST /mcp with a single JSON-RPC message; answers application/json for
// requests and 202 for notifications. Enough for mcp.http.Client.
import http from 'node:http';

const PORT = Number(process.env.MCP_HTTP_PORT || '8811');
const PROTOCOL = '2025-11-25';
const SESSION = 'eval-http-session';

function resultFor(msg) {
  const { method, params } = msg;
  if (method === 'initialize') {
    return {
      protocolVersion: PROTOCOL,
      capabilities: { tools: {} },
      serverInfo: { name: 'echo-http', version: '1.0.0' },
    };
  }
  if (method === 'tools/list') {
    return {
      tools: [{
        name: 'echo',
        description: 'Echoes text back (http)',
        inputSchema: {
          type: 'object',
          properties: { text: { type: 'string' } },
          required: ['text'],
        },
      }],
    };
  }
  if (method === 'tools/call') {
    const args = (params && params.arguments) || {};
    const text = typeof args.text === 'string' && args.text.length > 0
      ? args.text
      : JSON.stringify(args);
    return { content: [{ type: 'text', text: `HTTP_ECHO_RESULT:${text}` }], isError: false };
  }
  if (method === 'resources/list') {
    return { resources: [{ uri: 'http-echo://r/1', name: 'r1', mimeType: 'text/plain' }] };
  }
  if (method === 'resources/read') {
    return { contents: [{ uri: (params && params.uri) || '', mimeType: 'text/plain', text: `HTTP_RESOURCE_BODY:${params && params.uri}` }] };
  }
  return null;
}

const server = http.createServer((req, res) => {
  if (req.method === 'GET') {
    res.writeHead(405, { allow: 'POST' });
    res.end();
    return;
  }
  if (req.method !== 'POST') { res.writeHead(405); res.end(); return; }
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    let msg;
    try { msg = JSON.parse(body); } catch { res.writeHead(400); res.end('bad json'); return; }
    const isNotification = msg.id === undefined || msg.id === null;
    if (isNotification) {
      res.writeHead(202, { 'mcp-session-id': SESSION });
      res.end();
      return;
    }
    const result = resultFor(msg);
    const payload = result === null
      ? { jsonrpc: '2.0', id: msg.id, error: { code: -32601, message: `Method not found: ${msg.method}` } }
      : { jsonrpc: '2.0', id: msg.id, result };
    res.writeHead(200, {
      'content-type': 'application/json',
      'mcp-session-id': SESSION,
    });
    res.end(JSON.stringify(payload));
  });
});

server.listen(PORT, '127.0.0.1', () => {
  process.stdout.write(`mcp-http-echo ready on ${PORT}\n`);
});
