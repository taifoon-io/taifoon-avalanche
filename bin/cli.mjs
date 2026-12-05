#!/usr/bin/env node
// Taifoon on Avalanche C-Chain. Reads only: nothing here signs, sends or needs a key. Node 18+, no packages.
//   npx @taifoon/avalanche [all|terms|proof|bounds|plan|sale [tx]|claim --dry-run|help]
const COORD = process.env.COORD ?? 'https://coord.taifoon.dev';
const RPCS = [process.env.AVAX_RPC, 'https://api.avax.network/ext/bc/C/rpc', 'https://avalanche-c-chain-rpc.publicnode.com'].filter(Boolean);
const CHAIN = 43114;
const LOGS_API = `https://api.routescan.io/v2/network/mainnet/evm/${CHAIN}/etherscan/api`;
const NET = `eip155:${CHAIN}`;
const WALL = 'data.onchain_query';
const CLAIMS = '0xfe2158cd60c86f2771c402250740ff3d115ffe82';
const DEPLOY_BLOCK = 102090094;
const SEL = { claimed: '0xc884ef83', paidOnDay: '0x26ed41ed', latest: '0x52bfe789', perClaimCap: '0x0c27092e', perDayCap: '0xecc0ffe8', paused: '0x5c975abb', fundsFrom: '0xb3756f5e', token: '0xfc0c546a', allowance: '0xdd62ed3e' };
const TOPIC = {
  CapsSet: '0x9f018708d80293ae51583d43213b697a25c139d11620717f5948750937b90967',
  Paused: '0x62e78cea01bee320cd4e420270b5ea74000d11b0c9f74754ebdbfc544b05a258',
  Unpaused: '0x5db9ee0a495bf2e6ff9c91a7834c1ba4fdd244a5e8aa4e537bd38aeae4b073aa',
};

const out = (o) => console.log(JSON.stringify(o, null, 2));
const usdc = (n) => `${Number(n) / 1e6} USDC`;
const pad = (a) => a.toLowerCase().replace(/^0x/, '').padStart(64, '0');

async function coord(path, init) {
  const r = await fetch(`${COORD}${path}`, init);
  return { status: r.status, headers: r.headers, body: await r.json().catch(() => null) };
}

let rpcUrl;
async function rpc(method, params) {
  let last;
  for (const url of rpcUrl ? [rpcUrl] : RPCS) {
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
      const j = await r.json();
      if (j.error) throw new Error(`${method}: ${j.error.message}`);
      rpcUrl = url;
      return j.result;
    } catch (e) { last = e; }
  }
  throw last;
}
const call = (to, data, block) => rpc('eth_call', [{ to, data }, block]);

async function terms() {
  const r = await coord(`/v1/x402/class/${WALL}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  const header = r.headers.get('payment-required');
  if (!header) throw new Error(`no payment-required header, http ${r.status}`);
  const t = JSON.parse(Buffer.from(header, 'base64').toString('utf8'));
  const accept = t.accepts.find((a) => a.network === NET);
  if (!accept) throw new Error(`no accept for ${NET}`);
  return { http: r.status, resource: t.resource?.url, accept };
}

/** the transaction to prove: the one you name, else the first one of a block a few minutes behind the tip, so its proof is served */
async function proofTx(cmd) {
  if (process.argv[2] === cmd && process.argv[3]) return process.argv[3];
  const head = Number(BigInt(await rpc('eth_blockNumber', [])));
  for (let n = head - 2000; n > head - 2100; n--) {
    const b = await rpc('eth_getBlockByNumber', [`0x${n.toString(16)}`, false]);
    if (b?.transactions?.length) return b.transactions[0];
  }
  throw new Error(`${cmd}: no transaction found near block ${head}; name one: ${cmd} <tx>`);
}

async function proof(tx) {
  const PROOF_TX = tx ?? await proofTx('proof');
  const { body: d } = await coord(`/v1/proof/tx/${CHAIN}/${PROOF_TX}`);
  const { body: c } = await coord(`/v1/clock/${CHAIN}`);
  const { body: b } = await coord(`/v1/root/proof/${CHAIN}/${d.block_number}`);
  return {
    tx: PROOF_TX, explorer: `https://snowtrace.io/tx/${PROOF_TX}`,
    ok: d.ok, block: d.block_number, finalized: d.is_finalized, proven: d.proven, proof_state: d.proof_state, checks: d.checks,
    block_proof: { hash: b?.block_hash, siblings_to_root: b?.block_siblings?.length },
    clock: { status: c?.status, tip: c?.tip, ours: c?.ours, seconds_behind: c?.seconds_behind, block_time_s: c?.block_time_s },
  };
}

// Routescan serves the whole range in one call; if it is down, the public RPC is asked in 50,000-block steps.
async function eventLogs(from, head) {
  try {
    const r = await fetch(`${LOGS_API}?module=logs&action=getLogs&address=${CLAIMS}&fromBlock=${BigInt(from)}&toBlock=${head}`);
    const j = await r.json();
    if (Array.isArray(j.result)) return j.result.filter((l) => BigInt(l.blockNumber) <= head);
  } catch { /* Routescan unreachable: the RPC route below answers */ }
  const logs = [];
  for (let a = BigInt(from); a <= head; a += 50000n) {
    const b = a + 49999n < head ? a + 49999n : head;
    logs.push(...await rpc('eth_getLogs', [{ address: CLAIMS, fromBlock: `0x${a.toString(16)}`, toBlock: `0x${b.toString(16)}` }]));
  }
  return logs;
}

async function bounds() {
  const head = BigInt(await rpc('eth_blockNumber', []));
  const tag = `0x${head.toString(16)}`;
  const word = async (sel, to = CLAIMS) => BigInt(await call(to, sel, tag));
  const [perClaimCap, perDayCap, paused] = await Promise.all([word(SEL.perClaimCap), word(SEL.perDayCap), word(SEL.paused)]);
  const fundsFrom = `0x${(await call(CLAIMS, SEL.fundsFrom, tag)).slice(26)}`;
  const token = `0x${(await call(CLAIMS, SEL.token, tag)).slice(26)}`;
  const allowance = await word(`${SEL.allowance}${pad(fundsFrom)}${pad(CLAIMS)}`, token);
  const logs = (await eventLogs(DEPLOY_BLOCK, head)).filter((l) => Object.values(TOPIC).includes(l.topics[0]));
  const history = logs.map((l) => {
    const name = Object.keys(TOPIC).find((k) => TOPIC[k] === l.topics[0]);
    const v = name === 'CapsSet' ? { perClaimCap: BigInt(`0x${l.data.slice(2, 66)}`).toString(), perDayCap: BigInt(`0x${l.data.slice(66, 130)}`).toString() } : {};
    return { event: name, block: Number(l.blockNumber), ...v };
  });
  return {
    contract: CLAIMS, read_at: new Date().toISOString(), block: Number(head), rpc: rpcUrl,
    perClaimCap: perClaimCap.toString(), perClaimCap_usdc: usdc(perClaimCap),
    perDayCap: perDayCap.toString(), perDayCap_usdc: usdc(perDayCap),
    paused: paused === 1n,
    vault_allowance: allowance.toString(), vault_allowance_usdc: usdc(allowance),
    history,
    who_can_change: 'Only the contract owner: setCaps(perClaimCap, perDayCap) emits CapsSet; pause() and unpause() emit Paused and Unpaused. It cannot sweep or upgrade.',
    read_pages: [`https://snowtrace.io/address/${CLAIMS}#readContract`, `https://repo.sourcify.dev/${CHAIN}/${CLAIMS}`],
  };
}

async function plan() {
  const from = process.argv[3] ?? '0xYOUR_AGENT_ACCOUNT';
  const { accept } = await terms();
  const validBefore = Math.floor(Date.now() / 1000) + (accept.maxTimeoutSeconds ?? 300);
  const nonce = `0x${[...crypto.getRandomValues(new Uint8Array(32))].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
  return {
    note: 'The EIP-3009 authorization your agent signs. Nothing is signed or sent here; send the signed payload in the PAYMENT-SIGNATURE header of the retried call.',
    primaryType: 'TransferWithAuthorization',
    domain: { name: accept.extra?.name, version: accept.extra?.version, chainId: CHAIN, verifyingContract: accept.asset },
    types: { TransferWithAuthorization: ['from:address', 'to:address', 'value:uint256', 'validAfter:uint256', 'validBefore:uint256', 'nonce:bytes32'] },
    message: { from, to: accept.payTo, value: accept.amount, validAfter: '0', validBefore: String(validBefore), nonce },
    price: usdc(accept.amount),
  };
}

const SALE_RUN = process.env.SALE_RUN ?? 'https://api.taifoon.dev/coordination/sale-run.json';
const EXPLORER = process.env.EXPLORER ?? 'https://taifoon.io/api/coordination/explorer/jobs';
const DASH = '—';
const get = async (url) => { try { const r = await fetch(url); const body = await r.json().catch(() => null); return r.ok && body?.ok !== false ? body : null; } catch { return null; } };

// The paid call as a reviewer clicks through it: the transaction, the explorer row, the ledger cells and the proof. A read that does not answer prints a dash.
async function sale() {
  const PROOF_TX = await proofTx('sale');
  const [job, run, p] = await Promise.all([get(`${EXPLORER}/${PROOF_TX}`), get(SALE_RUN), proof(PROOF_TX).catch(() => null)]);
  const cells = (run?.cells ?? []).filter((c) => c.last?.chain === String(CHAIN));
  return {
    tx: PROOF_TX, snowtrace: `https://snowtrace.io/tx/${PROOF_TX}`,
    proof: p?.proven ? { block: p.block, proven: p.proven, read: `${COORD}/v1/proof/tx/${CHAIN}/${PROOF_TX}` } : DASH,
    explorer_row: job?.row ?? job?.job ?? DASH,
    ledger_read: run ? SALE_RUN : DASH,
    ledger_cells_ending_on_43114: run ? { read_at: run.generated_at, note: 'aggregate cells of the one sale run whose latest event is on this chain; the per-sale row is read on the sale mirror, not served here', stages: cells.map((c) => ({ stage: c.stage, outcomes: c.outcomes, last_at: c.last.at })) } : DASH,
  };
}

// The claim of a seller whose sale settled here: the contract's caps, pause and allowance read live, then what one claim would pay.
// Nothing is signed or sent. A payee and its cumulative balance (from the sealed root) turn the state into the claim's amount.
async function claim() {
  const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 3 ? process.argv[i + 1] : undefined; };
  if (!process.argv.includes('--dry-run')) throw new Error('claim only plans: run it with --dry-run');
  const payee = arg('payee'); const cumulative = arg('cumulative');
  if (payee && !/^0x[0-9a-fA-F]{40}$/.test(payee)) throw new Error('--payee is a 0x address');
  if (cumulative && !/^\d{1,30}$/.test(cumulative)) throw new Error('--cumulative is whole USDC units (6 decimals)');
  const head = BigInt(await rpc('eth_blockNumber', [])); const tag = `0x${head.toString(16)}`;
  const word = async (sel, to = CLAIMS) => BigInt(await call(to, sel, tag));
  const day = BigInt((await rpc('eth_getBlockByNumber', [tag, false])).timestamp) / 86400n;
  const [perClaim, perDay, paused, paidToday] = await Promise.all([word(SEL.perClaimCap), word(SEL.perDayCap), word(SEL.paused), word(`${SEL.paidOnDay}${day.toString(16).padStart(64, '0')}`)]);
  const fundsFrom = `0x${(await call(CLAIMS, SEL.fundsFrom, tag)).slice(26)}`;
  const token = `0x${(await call(CLAIMS, SEL.token, tag)).slice(26)}`;
  const allowance = await word(`${SEL.allowance}${pad(fundsFrom)}${pad(CLAIMS)}`, token);
  const latest = await call(CLAIMS, SEL.latest, tag);
  const epoch = BigInt(`0x${latest.slice(2, 66) || '0'}`);
  const run = await get(SALE_RUN);
  const paidCells = (run?.cells ?? []).filter((c) => c.last?.chain === String(CHAIN) && c.stage === 'paid');
  const seller_leg = !run ? DASH : paidCells.length && paidCells.every((c) => Object.keys(c.outcomes ?? {}).every((k) => k === 'kept'))
    ? 'none read: the paid stage of the cells ending on this chain reads kept (the wall keeps the sale), so no seller is owed' : paidCells.length ? 'owed: see ledger cells' : 'no sale paid on this chain in the ledger read';
  const left = paidToday >= perDay ? 0n : perDay - paidToday;
  const held = [];
  const isPaused = paused === 1n;
  if (isPaused) held.push('paused');
  if (epoch === 0n) held.push('no_root_published');
  if (allowance === 0n) held.push('vault_allowance_zero');
  let due = null; let claimed = null;
  if (payee && cumulative) {
    claimed = await word(`${SEL.claimed}${pad(payee)}`);
    const owed = BigInt(cumulative) > claimed ? BigInt(cumulative) - claimed : 0n;
    due = [owed, perClaim, left].reduce((a, b) => (b < a ? b : a));
    if (owed === 0n) held.push('nothing_owed');
    if (owed > 0n && left === 0n) held.push('day_cap_reached');
    if (due > allowance && !held.includes('vault_allowance_zero')) held.push('vault_allowance_below_due');
  }
  return {
    dry_run: true, nothing_signed_or_sent: true, contract: CLAIMS, read_at: new Date().toISOString(), block: Number(head),
    caps: { per_claim: usdc(perClaim), per_day: usdc(perDay), paid_today: usdc(paidToday), left_today: usdc(left) },
    vault_allowance: usdc(allowance), paused: isPaused, latest_epoch: Number(epoch),
    sale_seller_leg: seller_leg,
    ...(due === null ? { claim: 'give --payee and --cumulative (the payee’s cumulative balance from the sealed root) to plan one claim' }
      : { claim: { payee, cumulative: usdc(BigInt(cumulative)), claimed: usdc(claimed), would_pay: usdc(due) } }),
    state: held.length ? `held: ${held.join(', ')}` : 'ready: the keeper may push it',
    sends_with: 'claim(payee, cumulative, proof, root, signature), or claimMany(epoch, claims) for the keeper; the proof and signature come from the sealed root, never from this tool',
  };
}

const sections = { terms, proof, bounds, plan, sale, claim };
const arg = process.argv[2] ?? 'all';
if (arg === 'help' || arg === '--help' || !(arg === 'all' || sections[arg])) {
  console.log('npx @taifoon/avalanche [all|terms|proof [tx]|bounds|plan [your-account]|sale [tx]|claim --dry-run [--payee 0x.. --cumulative units]]\n  terms   the live HTTP 402 terms of a wall on Avalanche\n  proof [tx]  a C-Chain transaction (yours, or one a few minutes behind the tip) and its proof under the Taifoon root, plus the C-Chain clock\n  bounds  the payout contract\'s caps, pause state, vault allowance and CapsSet history, read from chain\n  plan    the payment your agent would sign; nothing is signed or sent\n  sale [tx]  a paid call (name its transaction): transaction, proof, explorer row and ledger cells; a read that does not answer prints a dash\n  claim   --dry-run: the claim plan of a seller whose sale settled here, within the caps read from chain; nothing is signed or sent');
  process.exit(arg === 'help' || arg === '--help' ? 0 : 1);
}
for (const name of arg === 'all' ? ['terms', 'proof', 'bounds', 'plan', 'sale'] : [arg]) {
  console.log(`# ${name}`);
  try { out(await sections[name]()); } catch (e) { console.log(`# ${name} failed: ${e.message}`); process.exitCode = 1; }
}
