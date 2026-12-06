#!/usr/bin/env node
// public-check.mjs: the guard a public repo of ours carries (vendored by lang/emit/public-guard.mjs, with public-guard-hashes.json beside it).
// Refuses (1) any address whose normal form hashes into the list of addresses of ours, and (2) a funding word on the same line as one of our
// account words. It prints file, line and the kind, never the token. Dependency-free; reads `git ls-files` (or the paths given).
//   node bin/public-check.mjs [path ...]
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const vendored = () => new Set(JSON.parse(readFileSync(join(HERE, 'public-guard-hashes.json'), 'utf8')).hashes);
const SELF = new Set(['public-check.mjs', 'public-guard-hashes.json']);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const HEX = /0x[0-9a-fA-F]{40,64}/g;
const B58 = /[1-9A-HJ-NP-Za-km-z]{32,44}/g;
const FUND = /\b(fund(s|ed|ing)?|top-?ups?|cctp)\b/i;
const ACCOUNT = /\b(payee|vault|treasury)\b/i;
const normHex = (a) => a.slice(2).toLowerCase().replace(/^0+/, '');

/** the findings of one text: [{line, kind}] (pure) */
export function scan(text, hashes = vendored()) {
  const out = [];
  text.split('\n').forEach((ln, i) => {
    if ((ln.match(HEX) ?? []).some((a) => hashes.has(sha(normHex(a))))) out.push({ line: i + 1, kind: 'address of ours' });
    else if ((ln.match(B58) ?? []).some((a) => hashes.has(sha(a)))) out.push({ line: i + 1, kind: 'address of ours' });
    if (FUND.test(ln) && ACCOUNT.test(ln)) out.push({ line: i + 1, kind: 'funding of an account of ours' });
  });
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const given = process.argv.slice(2);
  const HASHES = vendored();
  const files = given.length ? given : execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\0').filter(Boolean);
  let bad = 0;
  for (const f of files) {
    if (SELF.has(basename(f))) continue;
    let buf; try { buf = readFileSync(f); } catch { continue; }
    if (buf.includes(0)) continue;
    for (const h of scan(buf.toString('utf8'), HASHES)) { bad++; console.error(`public-check: ${f}:${h.line}: ${h.kind}`); }
  }
  if (bad) { console.error(`public-check: ${bad} finding(s); describe the account instead of naming it (coord docs/agents RULES, public material)`); process.exit(1); }
  console.log(`public-check: ${files.length} files clean (${HASHES.size} hashes)`);
}
