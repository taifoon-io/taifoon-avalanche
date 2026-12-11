// Taifoon on Avalanche: discover the walls, read a wall's 402, plan the EIP-3009 authorization the payer's own account signs, have the
// facilitator check it, send it to the wall, then read the grade, the listing, the payout and the proof. Nothing here holds a key,
// signs or settles: the payer signs with its own account, and the wall settles through the facilitator its 402 names.
import { readFileSync } from 'node:fs';

/** the network, token and facilitator, vendored from the coord language (scripts/vendor.mjs) */
export const RAIL = JSON.parse(readFileSync(new URL('../coord-lang/avalanche.json', import.meta.url), 'utf8'));
export const SCHEME = RAIL.facilitator.scheme;
/** the typed data the token's own EIP-3009 check recovers the signer from */
export const AUTHORIZATION_TYPES = { TransferWithAuthorization: [['from', 'address'], ['to', 'address'], ['value', 'uint256'], ['validAfter', 'uint256'], ['validBefore', 'uint256'], ['nonce', 'bytes32']]
  .map(([name, type]) => ({ name, type })) };

const COORD = () => process.env.TAIFOON_COORD ?? 'https://coord.taifoon.dev';
const lc = (s) => String(s ?? '').toLowerCase();
const isAddress = (a) => /^0x[0-9a-fA-F]{40}$/.test(a ?? '');
const b64json = (s) => JSON.parse(Buffer.from(s, 'base64').toString('utf8'));
const toB64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64');
const pad = (a) => lc(a).replace(/^0x/, '').padStart(64, '0');

async function getJson(url, init) {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(30_000) });
  const text = await r.text();
  let body; try { body = JSON.parse(text); } catch { body = { text: text.slice(0, 500) }; } // a non-JSON answer is kept as text for the refusal reason
  return { status: r.status, headers: r.headers, body };
}
export const coord = async (path, init) => (await getJson(`${COORD()}${path}`, init)).body;

/** the healthiest public RPC of the network, as the coord rotation reads it */
export async function rpcUrl() {
  if (process.env.AVAX_RPC) return process.env.AVAX_RPC;
  const d = await coord(`/v1/rpc/${RAIL.chain_id}`);
  if (!d.best) throw new Error(`no RPC for ${RAIL.network} in the coord rotation`);
  return d.best;
}
export async function rpc(method, params = []) {
  const { body } = await getJson(await rpcUrl(), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  if (body.error) throw new Error(`${method}: ${body.error.message}`);
  return body.result;
}

/**
 * The accepts entries of a 402 that pay on Avalanche, each checked against the vendored rail; `refused` names the ones that do not.
 * A discovery-document entry is a summary without the window and the signing domain, so `catalog` checks only what it carries.
 */
export function avalancheAccepts(accepts = [], { catalog = false } = {}) {
  const ok = []; const refused = [];
  for (const a of accepts) {
    if (a.network !== RAIL.network) continue;
    const why = a.scheme !== SCHEME ? 'invalid_scheme'
      : lc(a.asset) !== lc(RAIL.token.address) ? 'asset_mismatch'
      : !catalog && !(Number(a.maxTimeoutSeconds) > 0) ? 'invalid_payment_requirements'
      : !/^[1-9][0-9]*$/.test(String(a.amount)) ? 'invalid_payment_requirements'
      : !isAddress(a.payTo) ? 'invalid_payment_requirements'
      : !catalog && (a.extra?.name !== RAIL.token.eip712.name || a.extra?.version !== RAIL.token.eip712.version) ? 'invalid_payment_requirements'
      : null;
    (why ? refused : ok).push(why ? { scheme: a.scheme, reason: why } : a);
  }
  return { ok, refused };
}

/** Every resource in Taifoon's x402 discovery document that takes a payment on Avalanche, with its Avalanche accepts entries. */
export async function discover() {
  const d = await coord('/.well-known/x402');
  return (d.resourceCatalog ?? []).map((r) => ({ resource: r.resource, method: r.method, description: r.description, accepts: avalancheAccepts(r.accepts, { catalog: true }).ok }))
    .filter((r) => r.accepts.length);
}

/** A wall's live 402: called with no payment, its PAYMENT-REQUIRED terms decoded and its Avalanche entries checked. */
export async function terms(url, { method = 'POST', body = {} } = {}) {
  const init = { method, headers: { 'content-type': 'application/json' }, ...(method === 'GET' ? {} : { body: JSON.stringify(body) }) };
  const r = await getJson(url, init);
  const header = r.headers.get('payment-required');
  const req = header ? b64json(header) : r.body?.x402 ?? r.body;
  const { ok, refused } = avalancheAccepts(req?.accepts);
  return { status: r.status, x402Version: req?.x402Version ?? null, resource: req?.resource ?? { url }, accepts: ok, refused };
}

const randomNonce = () => `0x${[...crypto.getRandomValues(new Uint8Array(32))].map((x) => x.toString(16).padStart(2, '0')).join('')}`;

/** the payer's USDC balance in token units, or null when the chain cannot be read */
export async function balanceOf(payer) {
  try { return BigInt(await rpc('eth_call', [{ to: RAIL.token.address, data: `0x70a08231${pad(payer)}` }, 'latest'])); } catch { return null; } // a plan stays readable when the RPC is down: the balance is then null
}

/**
 * The EIP-3009 TransferWithAuthorization the payer's own account signs (viem `signTypedData`, ethers `signTypedData`): the token's
 * domain, the payee and amount of the 402 entry, a fresh nonce and a deadline inside the 402's window. Nothing is signed or sent here.
 */
export async function plan(accept, { payer, nowS = Math.floor(Date.now() / 1000), nonce = randomNonce(), withBalance = true } = {}) {
  if (accept.scheme !== SCHEME) throw new Error(`plan takes a ${SCHEME} entry`);
  if (!isAddress(payer)) throw new Error('name the paying address');
  const validBefore = nowS + Number(accept.maxTimeoutSeconds);
  const balance = withBalance ? await balanceOf(payer) : null;
  return {
    scheme: SCHEME, payer, validBefore,
    balance: balance === null ? null : { units: balance.toString(), enough: balance >= BigInt(accept.amount) },
    typedData: {
      domain: { name: accept.extra.name, version: accept.extra.version, chainId: RAIL.chain_id, verifyingContract: accept.asset },
      types: AUTHORIZATION_TYPES, primaryType: 'TransferWithAuthorization',
      message: { from: payer, to: accept.payTo, value: String(accept.amount), validAfter: '0', validBefore: String(validBefore), nonce },
    },
  };
}

/** the payload of a signed authorization: the signature and the authorization it covers, checked for shape */
export function authorizationPayload({ signature, authorization }) {
  if (!/^0x[0-9a-fA-F]{130}$/.test(signature ?? '')) throw new Error('a signature is 0x and 130 hex characters');
  const a = authorization ?? {};
  if (!isAddress(a.from) || !isAddress(a.to) || !/^0x[0-9a-fA-F]{64}$/.test(a.nonce ?? '')) throw new Error('the authorization needs from, to and a 32-byte nonce');
  for (const k of ['value', 'validAfter', 'validBefore']) if (!/^\d+$/.test(String(a[k] ?? ''))) throw new Error(`the authorization's ${k} is a whole number`);
  return { signature, authorization: { from: a.from, to: a.to, value: String(a.value), validAfter: String(a.validAfter), validBefore: String(a.validBefore), nonce: a.nonce } };
}

/** the x402 v2 payment envelope of an accepts entry and its payload */
export const envelope = (accept, payload, resource) => ({ x402Version: 2, ...(resource ? { resource } : {}), accepted: accept, payload });
export const paymentHeader = (env) => toB64(env);
/** the envelope inside a PAYMENT-SIGNATURE value */
export const readPaymentHeader = (value) => b64json(value);

/** The body /verify takes. A facilitator that reads a v2 body's `resource` and `accepted` at the top level (RAIL.facilitator.body) gets them beside the standard fields. */
export function facilitatorBody(env, accept) {
  const body = { x402Version: env.x402Version, paymentPayload: env, paymentRequirements: accept };
  if (RAIL.facilitator.body === 'top-level' && env.x402Version === 2) {
    const r = env.resource;
    body.resource = r && typeof r.url === 'string'
      ? { url: r.url, description: String(r.description ?? accept.description ?? ''), mimeType: String(r.mimeType ?? 'application/json') }
      : { url: String(accept.resource ?? ''), description: String(accept.description ?? ''), mimeType: 'application/json' };
    body.accepted = accept;
  }
  return body;
}

/** The facilitator's /verify of a payment: read-only, it changes no state and settles nothing. A refusal comes back as its reason, never a throw. */
export async function verify(accept, payload, resource) {
  const { status, body } = await getJson(`${process.env.TAIFOON_FACILITATOR ?? RAIL.facilitator.url}/verify`, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify(facilitatorBody(envelope(accept, payload, resource), accept)) });
  const reason = body.invalidReason ?? body.invalid_reason ?? body.invalidMessage ?? body.error ?? body.message ?? body.text ?? null;
  return { status, isValid: body.isValid === true, ...(body.isValid === true ? {} : { reason: String(reason ?? `http_${status}`) }), payer: body.payer ?? null };
}

/** Send a signed payment to the wall; the wall settles it through its facilitator and answers with the work */
export async function pay(url, env, { method = 'POST', body = {} } = {}) {
  const r = await getJson(url, { method, headers: { 'content-type': 'application/json', 'payment-signature': paymentHeader(env) }, ...(method === 'GET' ? {} : { body: JSON.stringify(body) }) });
  const pr = r.headers.get('payment-response');
  return { status: r.status, settlement: pr ? b64json(pr) : null, body: r.body };
}

/** a grade: the Jev decision a delivery got; with no id, the graded jobs across the layer */
export const grade = (decisionId) => coord(decisionId ? `/v1/judge/decisions/${encodeURIComponent(decisionId)}` : '/v1/jev/jobs');

/** List an agent by the URL of its own card. Returns the request; with `send` and a key it is posted. */
export async function listAgent({ cardUrl, apiKey, send = false }) {
  const request = { method: 'POST', url: `${COORD()}/v1/agents/register`, body: { card_url: cardUrl } };
  if (!send) return { request };
  if (!apiKey) throw new Error('a key is needed to list: POST /v1/register returns a free one');
  const { status, body } = await getJson(request.url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': apiKey }, body: JSON.stringify(request.body) });
  return { request, status, answer: body };
}

/** the payout state of a sale: what the buyer paid, the grade and the seller's leg; with no id and a seller's key, its own sales */
export const payout = (saleId, { apiKey } = {}) => coord(saleId ? `/v1/resale/sales/${encodeURIComponent(saleId)}` : `/v1/resale/sales${apiKey ? '?mine=1' : ''}`,
  apiKey ? { headers: { 'x-api-key': apiKey } } : undefined);

/** An Avalanche block (the newest under the root by default) and its proof under the Taifoon root; with a tx, the tx's proof too */
export async function prove({ block, tx } = {}) {
  const clock = await coord(`/v1/clock/${RAIL.chain_id}`);
  const txProof = tx ? await coord(`/v1/proof/tx/${RAIL.chain_id}/${tx}`) : null;
  const b = block ?? txProof?.block_number ?? clock.ours;
  const p = await coord(`/v1/root/proof/${RAIL.chain_id}/${b}`);
  return {
    network: RAIL.network, clock: { status: clock.status, ours: clock.ours, tip: clock.tip, block_time_s: clock.block_time_s },
    proven: p.proven !== false && (p.block_siblings?.length ?? 0) > 0,
    block: { number: p.block_number, hash: p.block_hash, siblings_to_root: p.block_siblings?.length ?? 0, twig_root: p.twig_root, mini_mmr_root: p.mini_mmr_root },
    ...(txProof ? { tx: { hash: tx, ok: txProof.ok, proven: txProof.proven, proof_state: txProof.proof_state, checks: txProof.checks } } : {}),
    read: `${COORD()}/v1/root/proof/${RAIL.chain_id}/${b}`,
  };
}
