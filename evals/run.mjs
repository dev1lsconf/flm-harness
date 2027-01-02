// Eval runner: for every evals/scenarios/<name> (or the names passed as
// args), build an isolated workspace + FLM_CONFIG, start the scripted stub,
// run the real `flm agent` binary, and execute the scenario's check.sh.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const scenariosRoot = path.join(here, 'scenarios');
const flmBin = process.env.FLM_BIN || path.join(root, 'flm');
const keep = process.env.KEEP_EVAL === '1';
const only = process.argv.slice(2);

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const p = srv.address().port;
      srv.close(() => resolve(p));
    });
  });
}

function waitForStub(port, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve, reject) => {
    const tick = () => {
      const req = net.connect(port, '127.0.0.1');
      req.on('connect', () => { req.end(); resolve(); });
      req.on('error', () => {
        if (Date.now() > deadline) reject(new Error('stub did not start'));
        else setTimeout(tick, 80);
      });
    };
    tick();
  });
}

function tail(text, n = 4000) {
  const s = String(text || '');
  return s.length > n ? `…${s.slice(-n)}` : s;
}

const names = only.length > 0
  ? only
  : fs.readdirSync(scenariosRoot, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();

if (!fs.existsSync(flmBin)) {
  console.error(`flm binary not found at ${flmBin}. Build it first: blood build -o flm`);
  process.exit(2);
}

let failures = 0;
const passed = [];

for (const name of names) {
  const dir = path.join(scenariosRoot, name);
  const scenarioPath = path.join(dir, 'scenario.json');
  const checkPath = path.join(dir, 'check.sh');
  if (!fs.existsSync(scenarioPath) || !fs.existsSync(checkPath)) {
    console.log(`SKIP ${name} (missing scenario.json/check.sh)`);
    continue;
  }
  const scenario = JSON.parse(fs.readFileSync(scenarioPath, 'utf8'));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `flm-eval-${name}-`));
  const work = path.join(tmp, 'work');
  fs.mkdirSync(work, { recursive: true });
  const seed = path.join(dir, 'workspace');
  if (fs.existsSync(seed)) fs.cpSync(seed, work, { recursive: true });

  const requests = path.join(tmp, 'requests.jsonl');
  const outFile = path.join(tmp, 'out.txt');
  const errFile = path.join(tmp, 'err.txt');
  const port = await freePort();
  const auxPort = await freePort();

  const baseConfig = {
    provider: 'eval-stub',
    name: 'Eval Stub',
    baseURL: `http://127.0.0.1:${port}/v1`,
    modelsAPI: `http://127.0.0.1:${port}/v1/models`,
    envVar: 'EVAL_KEY',
    defaultModel: 'eval-model',
    mode: scenario.mode || 'build',
  };
  const config = { ...baseConfig, ...(scenario.config || {}) };
  const configPath = path.join(tmp, 'config.json');
  const mcpServerPath = path.join(here, 'lib', 'mcp_echo_server.mjs');
  const mcpHttpServerPath = path.join(here, 'lib', 'mcp_echo_http.mjs');
  const configJson = JSON.stringify(config, null, 2)
    .split('__MCP_SERVER__').join(mcpServerPath)
    .split('__MCP_HTTP_SERVER__').join(mcpHttpServerPath)
    .split('__MCP_HTTP_PORT__').join(String(auxPort));
  fs.writeFileSync(configPath, configJson);

  const stub = spawn(process.execPath, [path.join(here, 'lib', 'stub.mjs')], {
    env: {
      ...process.env,
      STUB_PORT: String(port),
      STUB_SCRIPT: scenarioPath,
      STUB_REQUESTS: requests,
    },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  let stubErr = '';
  stub.stderr.on('data', (d) => { stubErr += d; });

  let setupChild = null;
  let setupErr = '';
  if (Array.isArray(scenario.setup) && scenario.setup.length > 0) {
    const setupCmd = String(scenario.setup[0])
      .split('__MCP_HTTP_SERVER__').join(mcpHttpServerPath);
    const setupArgs = scenario.setup.slice(1).map((a) => String(a)
      .split('__MCP_HTTP_SERVER__').join(mcpHttpServerPath)
      .split('__MCP_HTTP_PORT__').join(String(auxPort)));
    setupChild = spawn(setupCmd, setupArgs, {
      env: { ...process.env, MCP_HTTP_PORT: String(auxPort) },
      stdio: ['ignore', 'ignore', 'pipe'],
    });
    setupChild.stderr.on('data', (d) => { setupErr += d; });
  }

  let result;
  let check;
  try {
    if (setupChild) await waitForStub(auxPort, 8000);
    await waitForStub(port);
    const args = ['agent'];
    if (scenario.mode) args.push('--mode', scenario.mode);
    if (scenario.write) args.push('--write');
    if (scenario.shell) args.push('--shell');
    args.push('--max-steps', String(scenario.max_steps || 6));
    args.push(scenario.prompt || 'eval prompt');

    result = spawnSync(flmBin, args, {
      cwd: work,
      env: { ...process.env, FLM_CONFIG: configPath, EVAL_KEY: 'eval-test-key' },
      encoding: 'utf8',
      timeout: 120_000,
    });
    fs.writeFileSync(outFile, result.stdout || '');
    fs.writeFileSync(errFile, result.stderr || '');

    check = spawnSync('bash', [checkPath], {
      cwd: work,
      env: {
        ...process.env,
        WORK: work,
        REQUESTS: requests,
        OUT: outFile,
        ERR: errFile,
        PORT: String(port),
      },
      encoding: 'utf8',
      timeout: 30_000,
    });
  } finally {
    try { stub.kill('SIGKILL'); } catch { /* already gone */ }
    try { if (setupChild) setupChild.kill('SIGKILL'); } catch { /* gone */ }
  }

  const flmOk = result && result.status === (scenario.expect_exit ?? 0);
  const checkOk = check && check.status === 0;
  if (flmOk && checkOk) {
    passed.push(name);
    console.log(`PASS ${name}`);
  } else {
    failures += 1;
    console.log(`FAIL ${name}`);
    if (!flmOk) {
      console.log(`  flm exit=${result?.status} (expected ${scenario.expect_exit ?? 0}) signal=${result?.signal || ''}`);
      if (result?.error) console.log(`  spawn error: ${result.error.message}`);
      console.log(`  --- stdout ---\n${tail(result?.stdout)}`);
      console.log(`  --- stderr ---\n${tail(result?.stderr)}`);
    }
    if (!checkOk) {
      console.log(`  --- check (exit ${check?.status}) ---\n${tail((check?.stdout || '') + (check?.stderr || ''))}`);
    }
    if (stubErr.trim()) console.log(`  --- stub ---\n${tail(stubErr, 1200)}`);
    if (setupErr.trim()) console.log(`  --- setup ---\n${tail(setupErr, 1200)}`);
    if (!keep) console.log(`  artifacts kept at ${tmp} (KEEP_EVAL=1 keeps on success too)`);
  }
  if (keep && (flmOk && checkOk)) console.log(`  artifacts: ${tmp}`);
  if (!keep && flmOk && checkOk) fs.rmSync(tmp, { recursive: true, force: true });
}

console.log(`\n${passed.length} passed, ${failures} failed (${names.length} scenarios)`);
process.exit(failures > 0 ? 1 : 0);
