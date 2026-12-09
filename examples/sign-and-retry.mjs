// Sign the payment that `plan` prints with your own key, and print the PAYMENT-SIGNATURE value of the retried call. Nothing is sent.
//   cd examples && npm install
//   AGENT_KEY=0x… node sign-and-retry.mjs
// AGENT_KEY is read from the environment only; never write it into a file.
import { execFileSync } from 'node:child_process';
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
const { terms } = cli('terms');
const { plan } = cli('plan', account.address);

const types = { [plan.primaryType]: plan.types[plan.primaryType].map((f) => { const [name, type] = f.split(':'); return { name, type }; }) };
const message = { ...plan.message, value: BigInt(plan.message.value), validAfter: BigInt(plan.message.validAfter), validBefore: BigInt(plan.message.validBefore) };
const signature = await account.signTypedData({ domain: plan.domain, types, primaryType: plan.primaryType, message });

const payment = { x402Version: 2, resource: { url: terms.resource }, accepted: terms.accept, payload: { signature, authorization: plan.message } };
console.log(JSON.stringify({
  signed: true,
  payer: account.address,
  resource: terms.resource,
  'PAYMENT-SIGNATURE': Buffer.from(JSON.stringify(payment)).toString('base64'),
  next: `retry the call with this header: curl -X POST ${terms.resource} -H 'content-type: application/json' -H 'PAYMENT-SIGNATURE: <the value above>' -d '{}'; this script sends nothing`,
}, null, 2));
