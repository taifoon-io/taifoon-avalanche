// Is a C-Chain transaction proven under the Taifoon root?  node examples/prove-a-tx.mjs 0xTXHASH   (Node 18+, reads only)
const tx = process.argv[2];
if (!/^0x[0-9a-fA-F]{64}$/.test(tx ?? '')) { console.error('usage: node examples/prove-a-tx.mjs 0xTXHASH'); process.exit(2); }
const d = await (await fetch(`https://coord.taifoon.dev/v1/proof/tx/43114/${tx}`)).json();
console.log(JSON.stringify({ ok: d.ok, block: d.block_number, finalized: d.is_finalized, proven: d.proven, proof_state: d.proof_state, checks: d.checks }, null, 2));
