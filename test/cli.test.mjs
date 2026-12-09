// The CLI against a stand-in chain and log index: the bounds history read from Routescan and, when Routescan is down, from the RPC in
// 50,000-block steps; the --json output. No network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('../bin/cli.mjs', import.meta.url));
const DEPLOY = 102090094;
const HEAD = DEPLOY + 120000;
const CAPS_SET = '0x9f018708d80293ae51583d43213b697a25c139d11620717f5948750937b90967';
const word = (n) => BigInt(n).toString(16).padStart(64, '0');
const hex = (n) => `0x${BigInt(n).toString(16)}`;
const LOGS = [DEPLOY, DEPLOY + 60000, DEPLOY + 110000].map((b, i) => ({
  blockNumber: hex(b), topics: [CAPS_SET], data: `0x${word(5000000 * (i + 1))}${word(1000000000)}`,
}));
const CALLS = { '0x0c27092e': 5000000, '0xecc0ffe8': 1000000000, '0x5c975abb': 0, '0xb3756f5e': 1, '0xfc0c546a': 2, '0xdd62ed3e': 7 };

/** one server for both: JSON-RPC on POST, the Routescan logs API on GET (answering, or down) */
async function stand(routescan) {
  const asked = { getLogs: 0, routescan: 0 };
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      if (req.method === 'GET') {
        asked.routescan++;
        if (!routescan) { res.writeHead(503); res.end('down'); return; }
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ status: '1', result: LOGS })); return;
      }
      const { id, method, params } = JSON.parse(body);
      let result;
      if (method === 'eth_blockNumber') result = hex(HEAD);
      else if (method === 'eth_call') result = `0x${word(CALLS[params[0].data.slice(0, 10)] ?? 0)}`;
      else if (method === 'eth_getLogs') {
        asked.getLogs++;
        const [a, b] = [BigInt(params[0].fromBlock), BigInt(params[0].toBlock)];
        result = LOGS.filter((l) => BigInt(l.blockNumber) >= a && BigInt(l.blockNumber) <= b);
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ jsonrpc: '2.0', id, result }));
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}`;
  return { env: { AVAX_RPC: url, LOGS_API: `${url}/logs` }, asked, close: () => server.close() };
}

const run = (args, env) => new Promise((resolve) => {
  execFile(process.execPath, [CLI, ...args], { env: { ...process.env, ...env } }, (err, stdout) => resolve({ code: err?.code ?? 0, stdout }));
});

test('bounds reads the same CapsSet history from the RPC when Routescan is down', async () => {
  const up = await stand(true);
  const a = await run(['bounds', '--json'], up.env);
  up.close();
  const down = await stand(false);
  const b = await run(['bounds', '--json'], down.env);
  down.close();
  assert.equal(a.code, 0);
  assert.equal(b.code, 0);
  assert.equal(up.asked.getLogs, 0);
  assert.equal(down.asked.routescan, 1);
  assert.equal(down.asked.getLogs, 3);
  const ha = JSON.parse(a.stdout).bounds.history;
  assert.equal(ha.length, 3);
  assert.deepEqual(JSON.parse(b.stdout).bounds.history, ha);
});

test('--json prints one compact object keyed by the command', async () => {
  const s = await stand(true);
  const { code, stdout } = await run(['--json', 'bounds'], s.env);
  s.close();
  assert.equal(code, 0);
  const lines = stdout.trim().split('\n');
  assert.equal(lines.length, 1);
  const r = JSON.parse(lines[0]);
  assert.deepEqual(Object.keys(r), ['bounds']);
  assert.equal(r.bounds.allowance, '7');
  assert.equal(r.bounds.paused, false);
});

test('--json names a failed command as an error object and exits 1', async () => {
  const { code, stdout } = await run(['claim', '--json'], {});
  assert.equal(code, 1);
  assert.match(JSON.parse(stdout).claim.error, /--dry-run/);
});
