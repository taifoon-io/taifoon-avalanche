#!/usr/bin/env node
// Writes coord-lang/avalanche.json from the coord language's generated exports. That file is the only place this repo gets its
// network, token and facilitator values from; nothing in src/ or bin/ types one.
//   COORD_GEN=<coord checkout>/lang/gen node scripts/vendor.mjs          write the file
//   COORD_GEN=<coord checkout>/lang/gen node scripts/vendor.mjs --check  fail when the committed file differs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'coord-lang', 'avalanche.json');
const NETWORK = 'eip155:43114';
const GEN = process.env.COORD_GEN;
if (!GEN) { process.stderr.write('vendor: set COORD_GEN to the lang/gen folder of a coord checkout\n'); process.exit(2); }
const J = (f) => JSON.parse(readFileSync(join(GEN, f), 'utf8'));

const payIn = J('pay-in.json');
const settle = J('settle-rule.json');
const door = (payIn.doors ?? []).find((d) => d.network === NETWORK);
if (!door) throw new Error(`vendor: the pay-in register has no door on ${NETWORK}`);
const f = payIn.facilitators?.[door.settled_by];
if (!f) throw new Error(`vendor: the door's facilitator ${door.settled_by} is not a row`);
const scheme = (f.schemes?.[NETWORK] ?? [])[0];
if (!scheme) throw new Error(`vendor: facilitator ${door.settled_by} names no scheme on ${NETWORK}`);
const token = settle.pay_tokens?.[NETWORK];
if (!token?.eip712) throw new Error(`vendor: the settle rule names no pay token with an EIP-712 domain on ${NETWORK}`);

const doc = {
  generated_from: 'coord lang/gen/pay-in.json (doors, facilitators) and lang/gen/settle-rule.json (pay_tokens), by scripts/vendor.mjs; never edit by hand',
  network: NETWORK,
  chain_id: Number(NETWORK.split(':')[1]),
  token: { symbol: token.symbol, address: token.address, decimals: token.decimals, eip712: { name: token.eip712.name, version: token.eip712.version } },
  facilitator: { id: door.settled_by, url: f.url, docs: f.terms, x402_version: 2, scheme, body: f.body ?? 'standard' },
  gas: door.gas ?? null,
};
const text = `${JSON.stringify(doc, null, 2)}\n`;
if (process.argv.includes('--check')) {
  const now = readFileSync(OUT, 'utf8');
  if (now !== text) { process.stderr.write('vendor: coord-lang/avalanche.json differs from the coord language (node scripts/vendor.mjs)\n'); process.exit(1); }
  process.stdout.write('vendor: coord-lang/avalanche.json is current\n');
} else { writeFileSync(OUT, text); process.stdout.write(`vendor: wrote ${OUT}\n`); }
