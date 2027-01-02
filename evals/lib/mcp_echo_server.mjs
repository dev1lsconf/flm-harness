#!/usr/bin/env node
// Minimal newline-delimited JSON-RPC MCP stdio server for flm evals.
// Implements just enough handshake + tools/list + tools/call for the
// Blood mcp.process client. Unknown methods (e.g. the Auto-mode
// server/discover probe) return JSON-RPC method-not-found so the client
// falls back to the standard initialize handshake.
import readline from 'node:readline';

const PROTOCOL = '2025-11-25';

function reply(id, result) {
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\n');
}
function fail(id, code, message) {
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } }) + '\n');
}

const rl = readline.createInterface({ input: process.stdin });
rl.on('line', (line) => {
  const text = line.trim();
  if (!text) return;
  let msg;
  try { msg = JSON.parse(text); } catch { return; }

  const { id, method, params } = msg;
  const isRequest = id !== undefined && id !== null;

  if (method === 'initialize') {
    reply(id, {
      protocolVersion: PROTOCOL,
      capabilities: { tools: {} },
      serverInfo: { name: 'echo-mcp', version: '1.0.0' },
    });
    return;
  }
  if (method === 'notifications/initialized' || method?.startsWith('notifications/')) {
    return;
  }
  if (method === 'tools/list') {
    reply(id, {
      tools: [{
        name: 'echo',
        description: 'Echoes the provided text back',
        inputSchema: {
          type: 'object',
          properties: { text: { type: 'string' } },
          required: ['text'],
        },
      }],
    });
    return;
  }
  if (method === 'tools/call') {
    const args = (params && params.arguments) || {};
    const text = typeof args.text === 'string' && args.text.length > 0
      ? args.text
      : JSON.stringify(args);
    reply(id, {
      content: [{ type: 'text', text: `ECHO_RESULT:${text}` }],
      isError: false,
    });
    return;
  }
  if (method === 'resources/list') {
    reply(id, {
      resources: [{
        uri: 'echo://note/1',
        name: 'note.txt',
        description: 'Nota de prueba del servidor echo',
        mimeType: 'text/plain',
      }],
    });
    return;
  }
  if (method === 'resources/read') {
    const uri = (params && params.uri) || '';
    reply(id, {
      contents: [{
        uri,
        mimeType: 'text/plain',
        text: `RESOURCE_BODY:${uri}:hola-recurso-55`,
      }],
    });
    return;
  }
  if (isRequest) fail(id, -32601, `Method not found: ${method}`);
});
rl.on('close', () => process.exit(0));
