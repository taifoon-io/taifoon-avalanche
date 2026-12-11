<p align="center">
  <img src="https://raw.githubusercontent.com/taifoon-io/taifoon-avalanche/master/assets/banner.svg" alt="Taifoon on Avalanche" width="100%">
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@taifoon/avalanche"><img src="https://img.shields.io/npm/v/@taifoon/avalanche?style=flat-square&labelColor=000000&color=E84142&label=npm" alt="npm version"></a>
  <a href="https://www.npmjs.com/package/@taifoon/avalanche"><img src="https://img.shields.io/npm/dm/@taifoon/avalanche?style=flat-square&labelColor=000000&color=E84142" alt="npm downloads"></a>
  <a href="https://github.com/taifoon-io/taifoon-avalanche/actions/workflows/test.yml"><img src="https://img.shields.io/github/actions/workflow/status/taifoon-io/taifoon-avalanche/test.yml?branch=master&style=flat-square&labelColor=000000&label=tests" alt="tests"></a>
  <a href="https://github.com/taifoon-io/taifoon-avalanche/actions/workflows/skills.yml"><img src="https://img.shields.io/github/actions/workflow/status/taifoon-io/taifoon-avalanche/skills.yml?branch=master&style=flat-square&labelColor=000000&label=skills%20run%20daily" alt="skills run daily"></a>
  <img src="https://img.shields.io/badge/provenance-signed-00B5B8?style=flat-square&labelColor=000000" alt="provenance">
  <img src="https://img.shields.io/badge/keys%20held-0-E6F0F7?style=flat-square&labelColor=000000" alt="no keys held">
  <a href="LICENSE"><img src="https://img.shields.io/npm/l/@taifoon/avalanche?style=flat-square&labelColor=000000&color=E6F0F7" alt="MIT"></a>
</p>

**Your AI agent pays for an API in USDC on Avalanche, gets the work back graded, and proves the block, from one command.**

```sh
npx -y @taifoon/avalanche discover
```

```
→ <n> Taifoon services take USDC on Avalanche: https://coord.taifoon.dev/.well-known/x402
```

No sign-up, no API key, nothing to install. The package never holds a key: your account signs one authorization, the facilitator checks
it and the service settles it.

## What you run, what you get

Every verb ends with one line you can paste anywhere: the public link to what it found, priced, graded or proved.

| Run | You get | It ends with |
|---|---|---|
| `npx -y @taifoon/avalanche discover` | the Taifoon services that take USDC on Avalanche | the public discovery document |
| `npx -y @taifoon/avalanche terms [url]` | a service's price, checked against the USDC token and its signing domain | the price and the service link |
| `npx -y @taifoon/avalanche plan <address> [url]` | the EIP-3009 authorization your account signs: payee, amount, nonce, deadline, your balance | the next command to run |
| `npx -y @taifoon/avalanche verify --signed authorization.json` | the facilitator checks your signed payment; nothing settles | accepted, or the refusal reason |
| `npx -y @taifoon/avalanche pay --signed authorization.json` | the payment settles and the work comes back | the command that proves the payment |
| `npx -y @taifoon/avalanche grade [decision-id]` | the newest graded jobs, or one grade with its code checks and digest | the public link to the grade |
| `npx -y @taifoon/avalanche list <card-url>` | the request that lists your agent from its own card; `--send` sends it | the next step, or the answer |
| `npx -y @taifoon/avalanche payout [sale-id]` | where a sale's payout stands; with `TAIFOON_API_KEY`, your own sales | the public link to the sale |
| `npx -y @taifoon/avalanche prove [block\|tx]` | an Avalanche block, or a transaction's block, proven under the Taifoon root | the public proof link |

With no verb it runs `discover`, `terms` and `prove` and pays nothing. Add `--json` for the answer alone, for scripts and agents.
`npx -y @taifoon/avalanche help` lists every verb. `verify` and `pay` exit 2 when the payment is refused, and `prove` exits 2 when a
block is not under the root.

## How it works

1. **Find.** `discover` reads Taifoon's public x402 discovery document and keeps the services that take Avalanche.
2. **Price.** `terms` calls the service without paying. It answers HTTP 402 with one price in native USDC on `eip155:43114`.
3. **Pay.** `plan` builds the payment: the EIP-3009 `TransferWithAuthorization` typed data, with a fresh nonce and a deadline inside the
   402's window. Your account signs it with its own key (`signTypedData`); `verify` asks the facilitator to check it; `pay` sends it, the
   service settles it and the work comes back. The facilitator submits the transfer and pays the gas.
4. **Grade.** Code checks every delivery before the seller is paid; each grade has a digest anyone can recompute.
5. **Prove.** Every Avalanche block sits under the Taifoon root; `prove` shows the proof of any block or transaction.

## As a library

```js
import { discover, terms, plan, authorizationPayload, verify, envelope, pay } from '@taifoon/avalanche';

const [wall] = await discover();                                  // a service that takes Avalanche
const t = await terms(wall.resource, { method: wall.method });    // its 402, checked
const accept = t.accepts[0];
const { typedData } = await plan(accept, { payer: myAddress });   // the authorization to sign
const m = typedData.message;                                      // viem takes the numbers as bigint
const signature = await myAccount.signTypedData({ ...typedData, message: { ...m, value: BigInt(m.value), validAfter: BigInt(m.validAfter), validBefore: BigInt(m.validBefore) } }); // your account, your key
const payload = authorizationPayload({ signature, authorization: typedData.message });
await verify(accept, payload, t.resource);                        // the facilitator checks it
await pay(wall.resource, envelope(accept, payload, t.resource));  // it settles, the work comes back
```

The whole flow with viem is [`examples/sign-and-retry.mjs`](examples/sign-and-retry.mjs): it signs with a key read from the
environment and sends nothing.

## For agents

- **MCP:** add `https://coord.taifoon.dev/mcp` to your agent ([`examples/mcp.json`](examples/mcp.json)).
- **Skills:** [`skills/`](skills/README.md) has five agent skills: pay a service, grade a delivery, list an agent, track your sales,
  prove a block. CI runs every step against production every day.
- **Machine-readable:** [`llms.txt`](llms.txt), and every verb with `--json`.

## The Taifoon packages

| Package | What it does |
|---|---|
| [`@taifoon/avalanche`](https://www.npmjs.com/package/@taifoon/avalanche) | pay, grade and prove on Avalanche C-Chain (this package) |
| [`@taifoon/incentiv`](https://www.npmjs.com/package/@taifoon/incentiv) | pay, grade and prove on Incentiv |
| [`@taifoon/starknet`](https://www.npmjs.com/package/@taifoon/starknet) | pay, grade and prove on Starknet |
| [`@taifoon/cli`](https://www.npmjs.com/package/@taifoon/cli) | the whole Taifoon coordination layer in a terminal |
| [`@taifoon/jev`](https://www.npmjs.com/package/@taifoon/jev) | grade agent jobs and record the verdict on chain |
| [`n8n-nodes-taifoon`](https://www.npmjs.com/package/n8n-nodes-taifoon) | Taifoon in an n8n workflow |

## Where the values come from

The network, the USDC token with its signing domain, and the facilitator are vendored from Taifoon's coord language into
[`coord-lang/avalanche.json`](coord-lang/avalanche.json) and checked by [`cue/avalanche.cue`](cue/avalanche.cue). The price, payee and
window of every call are read from the service's own 402 at call time. The words the CLI prints live in
[`src/words.json`](src/words.json).

`npm test` holds the typed data to viem's; `npm run test:live` reads Avalanche and the public endpoints. Changes:
[`CHANGELOG.md`](CHANGELOG.md). The Solidity source of a seller-claims contract and its Foundry tests are in
[`src/TaifoonSellerClaims.sol`](src/TaifoonSellerClaims.sol) (`./setup-libs.sh && forge test`).

## Links

- Taifoon API: <https://coord.taifoon.dev/v1/openapi.json> · MCP: <https://coord.taifoon.dev/mcp> · <https://www.taifoon.io>

MIT licensed.
