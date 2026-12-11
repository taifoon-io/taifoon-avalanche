// Sign the authorization that `plan` prints with your own key. Writes authorization.json (for `verify --signed` and `pay --signed`) and
// prints the PAYMENT-SIGNATURE value of the retried call. Nothing is sent.
//   cd examples && npm ci          (installs viem, the signer, once)
//   AGENT_KEY=0x… node sign-and-retry.mjs
// AGENT_KEY is read from the environment only; never write it into a file.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const key = process.env.AGENT_KEY;
if (!/^0x[0-9a-fA-F]{64}$/.test(key ?? '')) {
  console.error('set AGENT_KEY (the 0x-prefixed private key of the paying account); nothing is signed without it');
  process.exit(2);
}
const { privateKeyToAccount } = await import('viem/accounts');
const account = privateKeyToAccount(key);

const CLI = fileURLToPath(new URL('../bin/cli.mjs', import.meta.url));
const cli = (...args) => JSON.parse(execFileSync(process.execPath, [CLI, ...args, '--json'], { encoding: 'utf8' }));
const { plan, accept, wall } = cli('plan', account.address);
const { typedData } = plan;

const message = { ...typedData.message, value: BigInt(typedData.message.value), validAfter: BigInt(typedData.message.validAfter), validBefore: BigInt(typedData.message.validBefore) };
const signature = await account.signTypedData({ domain: typedData.domain, types: typedData.types, primaryType: typedData.primaryType, message });
const payload = { signature, authorization: typedData.message };
writeFileSync('authorization.json', `${JSON.stringify(payload, null, 2)}\n`);

const payment = { x402Version: 2, resource: { url: wall }, accepted: accept, payload };
console.log(JSON.stringify({
  signed: true,
  payer: account.address,
  wrote: 'authorization.json',
  'PAYMENT-SIGNATURE': Buffer.from(JSON.stringify(payment)).toString('base64'),
  next: 'check it with: npx -y @taifoon/avalanche verify --signed authorization.json; this script sends nothing',
}, null, 2));
