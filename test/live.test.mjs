// Live, against Avalanche mainnet and Taifoon's public endpoints (LIVE=1). Reads only: nothing is signed, sent or paid.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RAIL, SCHEME, discover, plan, prove, rpc, terms, verify } from '../src/index.mjs';

const live = { skip: process.env.LIVE !== '1' && 'set LIVE=1 to read the live endpoints' };
const PAYER = '0x1111111111111111111111111111111111111111';
const first = async () => {
  const walls = await discover();
  assert.ok(walls.length > 0);
  return walls.find((x) => x.method === 'POST' && x.resource.includes('/v1/x402/class/')) ?? walls[0];
};

test('the chain answers as the vendored rail says: its id and the token\'s decimals', live, async () => {
  assert.equal(Number(BigInt(await rpc('eth_chainId'))), RAIL.chain_id);
  const d = await rpc('eth_call', [{ to: RAIL.token.address, data: '0x313ce567' }, 'latest']);
  assert.equal(Number(BigInt(d)), RAIL.token.decimals);
});

test('the discovery document lists walls that take Avalanche, and a wall answers 402 with an exact entry', live, async () => {
  const w = await first();
  const t = await terms(w.resource, { method: w.method });
  assert.equal(t.status, 402);
  assert.ok(t.accepts.some((a) => a.scheme === SCHEME));
});

test('a plan reads the payer\'s balance from the chain and nothing is signed', live, async () => {
  const w = await first();
  const accept = (await terms(w.resource, { method: w.method })).accepts[0];
  const p = await plan(accept, { payer: PAYER });
  assert.equal(p.typedData.domain.chainId, RAIL.chain_id);
  assert.equal(typeof p.balance.units, 'string');
});

test('the facilitator refuses an unsigned authorization with a reason, and does not crash', live, async () => {
  const w = await first();
  const t = await terms(w.resource, { method: w.method });
  const accept = t.accepts[0];
  const p = await plan(accept, { payer: PAYER, withBalance: false });
  const v = await verify(accept, { signature: `0x${'00'.repeat(65)}`, authorization: p.typedData.message }, t.resource);
  assert.equal(v.isValid, false);
  assert.ok(v.reason.length > 0);
});

test('an Avalanche block is proven under the Taifoon root', live, async () => {
  const p = await prove();
  assert.equal(p.network, RAIL.network);
  assert.match(p.block.hash, /^0x[0-9a-f]{64}$/);
  assert.ok(p.block.siblings_to_root > 0);
});
