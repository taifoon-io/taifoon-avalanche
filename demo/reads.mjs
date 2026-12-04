// Reads only: nothing here signs, sends or needs a key. Node 18+, no packages.  node demo/reads.mjs [all|terms|tx|clock|block]
const BASE = process.env.COORD ?? 'https://coord.taifoon.dev';
const TX = '0x670c9af6f43ca064c0047037e6d25e2497989c96ff18be22942666bc5b244af2';
const CHAIN = 43114;

const get = async (path, init) => {
  const r = await fetch(`${BASE}${path}`, init);
  return { status: r.status, headers: r.headers, body: await r.json() };
};

const reads = {
  async terms() {
    const r = await get('/v1/x402/class/data.onchain_query', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    const terms = JSON.parse(Buffer.from(r.headers.get('payment-required'), 'base64').toString('utf8'));
    const accept = terms.accepts.find((a) => a.network === `eip155:${CHAIN}`);
    return { http: r.status, accept };
  },
  async tx() {
    const { body: d } = await get(`/v1/proof/tx/${CHAIN}/${TX}`);
    return { ok: d.ok, block: d.block_number, finalized: d.is_finalized, proven: d.proven, state: d.proof_state, superRoot: d.super_root_hash, checks: d.checks };
  },
  async clock() {
    const { body: d } = await get(`/v1/clock/${CHAIN}`);
    return { chain: d.chain, name: d.name, status: d.status, tip: d.tip, ours: d.ours, secondsBehind: d.seconds_behind, blockTimeS: d.block_time_s };
  },
  async block() {
    const tx = await reads.tx();
    const { body: d } = await get(`/v1/root/proof/${CHAIN}/${tx.block}`);
    return { block: d.block_number, hash: d.block_hash, siblings: d.block_siblings?.length };
  },
};

const want = process.argv[2] ?? 'all';
for (const name of want === 'all' ? Object.keys(reads) : [want]) {
  console.log(`# ${name}`);
  console.log(JSON.stringify(await reads[name](), null, 2));
}
