#!/usr/bin/env node
// Taifoon on Avalanche C-Chain. Reads only: nothing here signs, sends or needs a key. Node 18+, no packages.
//   npx @taifoon/avalanche [all|terms|proof|bounds|plan|help]
const COORD = process.env.COORD ?? 'https://coord.taifoon.dev';
const RPCS = [process.env.AVAX_RPC, 'https://api.avax.network/ext/bc/C/rpc', 'https://avalanche-c-chain-rpc.publicnode.com'].filter(Boolean);
const CHAIN = 43114;
const LOGS_API = `https://api.routescan.io/v2/network/mainnet/evm/${CHAIN}/etherscan/api`;
const NET = `eip155:${CHAIN}`;
const WALL = 'data.onchain_query';
const PROOF_TX = '0x670c9af6f43ca064c0047037e6d25e2497989c96ff18be22942666bc5b244af2';
const CLAIMS = '0xfe2158cd60c86f2771c402250740ff3d115ffe82';
const DEPLOY_TX = '0x5c24a25eb56383f209276bd965d2cf6ad56d30e9bb56024db0312f112cd078da';
const SEL = { perClaimCap: '0x0c27092e', perDayCap: '0xecc0ffe8', paused: '0x5c975abb', fundsFrom: '0xb3756f5e', token: '0xfc0c546a', allowance: '0xdd62ed3e' };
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

async function proof() {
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
  const from = (await rpc('eth_getTransactionReceipt', [DEPLOY_TX])).blockNumber;
  const logs = (await eventLogs(from, head)).filter((l) => Object.values(TOPIC).includes(l.topics[0]));
  const history = logs.map((l) => {
    const name = Object.keys(TOPIC).find((k) => TOPIC[k] === l.topics[0]);
    const v = name === 'CapsSet' ? { perClaimCap: BigInt(`0x${l.data.slice(2, 66)}`).toString(), perDayCap: BigInt(`0x${l.data.slice(66, 130)}`).toString() } : {};
    return { event: name, block: Number(l.blockNumber), tx: l.transactionHash, ...v };
  });
  return {
    contract: CLAIMS, read_at: new Date().toISOString(), block: Number(head), rpc: rpcUrl,
    perClaimCap: perClaimCap.toString(), perClaimCap_usdc: usdc(perClaimCap),
    perDayCap: perDayCap.toString(), perDayCap_usdc: usdc(perDayCap),
    paused: paused === 1n,
    vault_allowance: allowance.toString(), vault_allowance_usdc: usdc(allowance),
    history,
    who_can_change: 'A multisig of ours: setCaps(perClaimCap, perDayCap) emits CapsSet; pause() and unpause() emit Paused and Unpaused. It cannot sweep or upgrade.',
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

const sections = { terms, proof, bounds, plan };
const arg = process.argv[2] ?? 'all';
if (arg === 'help' || arg === '--help' || !(arg === 'all' || sections[arg])) {
  console.log('npx @taifoon/avalanche [all|terms|proof|bounds|plan [your-account]]\n  terms   the live HTTP 402 terms of a wall on Avalanche\n  proof   a real paid transaction and its proof under the Taifoon root, plus the C-Chain clock\n  bounds  the payout contract\'s caps, pause state, vault allowance and CapsSet history, read from chain\n  plan    the payment your agent would sign; nothing is signed or sent');
  process.exit(arg === 'help' || arg === '--help' ? 0 : 1);
}
for (const name of arg === 'all' ? Object.keys(sections) : [arg]) {
  console.log(`# ${name}`);
  try { out(await sections[name]()); } catch (e) { console.log(`# ${name} failed: ${e.message}`); process.exitCode = 1; }
}
