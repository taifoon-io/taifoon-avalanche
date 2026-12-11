// Offline: the typed data is held to viem's, the 402 checks to the spec's reason codes, the envelope and the facilitator body to their shapes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { hashTypedData, recoverTypedDataAddress } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { RAIL, SCHEME, authorizationPayload, avalancheAccepts, envelope, facilitatorBody, paymentHeader, plan, readPaymentHeader, verify } from '../src/index.mjs';

const PAYTO = '0x1111111111111111111111111111111111111111';
const entry = (over = {}) => ({ scheme: SCHEME, network: RAIL.network, amount: '800', asset: RAIL.token.address, payTo: PAYTO, maxTimeoutSeconds: 120,
  extra: { name: RAIL.token.eip712.name, version: RAIL.token.eip712.version }, ...over });

test('the rail is the vendored one: one network, its token and EIP-712 domain, one scheme', () => {
  assert.equal(RAIL.network, `eip155:${RAIL.chain_id}`);
  assert.equal(SCHEME, 'exact');
  assert.match(RAIL.token.address, /^0x[0-9a-fA-F]{40}$/);
  assert.ok(['standard', 'top-level'].includes(RAIL.facilitator.body));
});

test('a plan is the typed data the token recovers the signer from: signed by an account, it recovers that account', async () => {
  const account = privateKeyToAccount(generatePrivateKey());
  const p = await plan(entry(), { payer: account.address, nowS: 1_800_000_000, withBalance: false });
  assert.equal(p.validBefore, 1_800_000_120);
  assert.equal(p.balance, null);
  const { domain, types, primaryType, message } = p.typedData;
  assert.deepEqual(domain, { name: RAIL.token.eip712.name, version: RAIL.token.eip712.version, chainId: RAIL.chain_id, verifyingContract: RAIL.token.address });
  const typed = { domain, types, primaryType, message: { ...message, value: BigInt(message.value), validAfter: BigInt(message.validAfter), validBefore: BigInt(message.validBefore) } };
  const signature = await account.signTypedData(typed);
  assert.equal(await recoverTypedDataAddress({ ...typed, signature }), account.address);
  assert.match(hashTypedData(typed), /^0x[0-9a-f]{64}$/);
  const payload = authorizationPayload({ signature, authorization: message });
  assert.equal(payload.authorization.nonce, message.nonce);
});

test('a plan refuses a missing payer and an entry of another scheme', async () => {
  await assert.rejects(plan(entry(), { withBalance: false }), /paying address/);
  await assert.rejects(plan(entry({ scheme: 'other' }), { payer: PAYTO, withBalance: false }), /exact/);
});

test('a 402 entry off the rail is refused with the spec\'s reason; on it, kept', () => {
  const { ok, refused } = avalancheAccepts([entry(), entry({ asset: PAYTO }), entry({ maxTimeoutSeconds: 0 }), entry({ amount: '0' }), entry({ scheme: 'upto' }),
    entry({ extra: { name: 'x', version: '2' } }), { ...entry(), network: 'eip155:1' }]);
  assert.deepEqual(ok, [entry()]);
  assert.deepEqual(refused.map((r) => r.reason), ['asset_mismatch', 'invalid_payment_requirements', 'invalid_payment_requirements', 'invalid_scheme', 'invalid_payment_requirements']);
});

test('a discovery-document entry carries no window or domain and is kept; a live 402 entry without them is refused', () => {
  const summary = entry({ maxTimeoutSeconds: undefined, extra: undefined });
  assert.equal(avalancheAccepts([summary], { catalog: true }).ok.length, 1);
  assert.equal(avalancheAccepts([summary]).refused.length, 1);
});

test('an authorization payload with a malformed field is refused before any facilitator', () => {
  const ok = { signature: `0x${'ab'.repeat(65)}`, authorization: { from: PAYTO, to: PAYTO, value: '1', validAfter: '0', validBefore: '9', nonce: `0x${'00'.repeat(32)}` } };
  assert.ok(authorizationPayload(ok));
  assert.throws(() => authorizationPayload({ ...ok, signature: '0x12' }), /signature/);
  assert.throws(() => authorizationPayload({ ...ok, authorization: { ...ok.authorization, nonce: '0x1' } }), /nonce/);
  assert.throws(() => authorizationPayload({ ...ok, authorization: { ...ok.authorization, value: 'x' } }), /value/);
});

test('the payment header is the x402 v2 envelope, base64 JSON, and reads back', () => {
  const env = envelope(entry(), { signature: '0x', authorization: {} }, { url: 'https://example.com/x' });
  assert.deepEqual(JSON.parse(Buffer.from(paymentHeader(env), 'base64').toString()), { x402Version: 2, resource: { url: 'https://example.com/x' }, accepted: entry(), payload: { signature: '0x', authorization: {} } });
  assert.deepEqual(readPaymentHeader(paymentHeader(env)), env);
});

test('the /verify body carries the standard fields, and resource and accepted at the top level when the row says so', () => {
  const env = envelope(entry(), { signature: '0x' }, { url: 'https://example.com/x' });
  const b = facilitatorBody(env, entry());
  assert.deepEqual([b.x402Version, b.paymentPayload, b.paymentRequirements], [2, env, entry()]);
  if (RAIL.facilitator.body === 'top-level') assert.deepEqual([b.resource.url, b.accepted], ['https://example.com/x', entry()]);
  else assert.equal(b.accepted, undefined);
});

test('verify reports the facilitator\'s refusal reason, from either spelling, and an answer that is not JSON', async () => {
  const answers = [[200, { isValid: false, invalidReason: 'receiver_mismatch' }], [400, { isValid: false, error: 'bad body' }], [502, 'upstream down'], [200, { isValid: true, payer: PAYTO }]];
  let i = 0; let seen;
  const server = createServer((req, res) => {
    let raw = ''; req.on('data', (c) => { raw += c; });
    req.on('end', () => { seen = { url: req.url, body: JSON.parse(raw) }; const [status, body] = answers[i++]; res.writeHead(status); res.end(typeof body === 'string' ? body : JSON.stringify(body)); });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  process.env.TAIFOON_FACILITATOR = `http://127.0.0.1:${server.address().port}`;
  try {
    const run = () => verify(entry(), { signature: '0x', authorization: {} }, { url: 'https://example.com/x' });
    assert.deepEqual(await run(), { status: 200, isValid: false, reason: 'receiver_mismatch', payer: null });
    assert.equal(seen.url, '/verify');
    assert.equal((await run()).reason, 'bad body');
    assert.deepEqual([(await run()).isValid, (await run.call(null)).isValid], [false, true]);
  } finally { delete process.env.TAIFOON_FACILITATOR; server.close(); }
});
