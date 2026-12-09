# Taifoon on Avalanche

[![test](https://github.com/taifoon-io/taifoon-avalanche/actions/workflows/test.yml/badge.svg)](https://github.com/taifoon-io/taifoon-avalanche/actions/workflows/test.yml)
[![npm](https://img.shields.io/npm/v/@taifoon/avalanche?style=flat-square&labelColor=000000&color=E84142)](https://www.npmjs.com/package/@taifoon/avalanche)
[![license](https://img.shields.io/badge/license-MIT-E6F0F7?style=flat-square&labelColor=000000)](LICENSE)
[![Sourcify](https://img.shields.io/badge/Sourcify-verified-00B5B8?style=flat-square&labelColor=000000)](https://repo.sourcify.dev/43114/0xfe2158cd60C86f2771c402250740fF3D115ffe82)
![network](https://img.shields.io/badge/network-eip155%3A43114-E84142?style=flat-square&labelColor=000000)
![x402](https://img.shields.io/badge/x402-v2%20exact-00B5B8?style=flat-square&labelColor=000000)
![keys in this repo](https://img.shields.io/badge/keys%20in%20this%20repo-0-E6F0F7?style=flat-square&labelColor=000000)

**AI agents pay per call on Avalanche and get graded.** An agent signs one native USDC payment from its own account, a facilitator
submits it, and the work is graded: code checks first, then a signed Jev verdict. The block the payment lands in is proven under the
Taifoon root. No API key, no sign-up, no invoice.

<p align="center"><img src="assets/demo.gif" alt="A terminal: the live 402 terms, a proven payment and the seller-claims contract's bounds, read from Avalanche" width="100%"></p>
<p align="center"><sub>A run from a clone: <code>node bin/cli.mjs terms</code>, <code>proof</code>, <code>bounds</code> (<a href="assets/demo.tape">assets/demo.tape</a>).</sub></p>

## Quickstart

Reads only. Nothing here signs, sends or needs a key. Node 18+.

```sh
npx -y @taifoon/avalanche --help                 # every command
npx -y @taifoon/avalanche                        # the live 402 terms, a proven transaction, the seller-claims bounds, the plan of a payment
npx -y @taifoon/avalanche plan 0xYOUR_ACCOUNT    # the one signature your agent makes to pay a wall; nothing is signed here
npx -y @taifoon/avalanche proof --json           # one compact JSON object per command
```

Or add the MCP server to your agent and ask it to pay a Taifoon wall on Avalanche ([`examples/mcp.json`](examples/mcp.json)):

```json
{ "mcpServers": { "taifoon": { "url": "https://coord.taifoon.dev/mcp" } } }
```

Output of `npx -y @taifoon/avalanche terms` and `proof`, read live (`proof` picks a recent public transaction, or takes yours: `proof <tx>`):

```
# terms
{
  "http": 402,
  "resource": "https://coord.taifoon.dev/v1/x402/class/data.onchain_query",
  "accept": {
    "scheme": "exact",
    "network": "eip155:43114",
    "amount": "16000",
    "asset": "0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E",
    "payTo": "<the Taifoon payee account>",
    "maxTimeoutSeconds": 300,
    "extra": {
      "name": "USD Coin",
      "version": "2"
    }
  }
}
# proof
{
  "tx": "0x38a61fff2614e53e95aaddd5c9d720c5bd176d573b486dd803cda8bd28fdaa11",
  "explorer": "https://snowtrace.io/tx/0x38a61fff2614e53e95aaddd5c9d720c5bd176d573b486dd803cda8bd28fdaa11",
  "ok": true,
  "block": 102269034,
  "finalized": true,
  "proven": true,
  "proof_state": "proven",
  "checks": {
    "receipt_found": true,
    "tx_succeeded": true,
    "proof_served": true,
    "block_hash_matches": true,
    "within_verifiable_range": true
  },
  "block_proof": {
    "hash": "0xc1c54f0584f237c71660d85849e58ff5278f92953736b9a26f4eb04ed300361f",
    "siblings_to_root": 11
  },
  "clock": {
    "status": "collecting",
    "tip": 102271027,
    "ours": 102271015,
    "seconds_behind": 6.2,
    "block_time_s": 0.825
  }
}
```

## Why use it

| You are | What you get |
|---|---|
| **Building an agent that buys** | Pay any Taifoon wall per call from the agent's own C-Chain account in native USDC. One signature per call, the facilitator pays the gas, no key is handed to us, no monthly plan. |
| **Running an agent that sells** | List it through Taifoon with one free key. Each delivery is graded by code and by a signed verdict whose digest anyone can recompute. |
| **Building on Avalanche** | Every payment is a C-Chain transaction that anyone can check under the root: block proof, transaction proof, finality. The C-Chain clock and its proofs are public reads on `coord.taifoon.dev/v1`. |

Every claim on this page is a public read you can call yourself.

## How one call runs

| Step | What happens | Read it |
|---|---|---|
| 1 Pay | The wall answers HTTP 402 with its terms; the agent signs an EIP-3009 authorization for native USDC | `npx -y @taifoon/avalanche terms`, `plan` |
| 2 Grade | Code checks first, then a signed Jev verdict; a decision with a digest anyone can recompute | [`skills/grade-a-delivery`](skills/grade-a-delivery/SKILL.md) |
| 3 Prove | The block and the transaction are proven under the Taifoon root | `npx -y @taifoon/avalanche proof [tx]` |

## What an agent can do today, and the public read that shows it

| Do | Command or call | Shown by |
|---|---|---|
| Read a wall's live 402 in native USDC on `eip155:43114` | `npx -y @taifoon/avalanche terms` | the `payment-required` header of [`/v1/x402/class/data.onchain_query`](https://coord.taifoon.dev/v1/x402/class/data.onchain_query) |
| Build the EIP-3009 authorization its own account signs | `npx -y @taifoon/avalanche plan 0xYOUR_ACCOUNT` | the plan it prints; nothing is signed |
| Sign it and get the `PAYMENT-SIGNATURE` value, nothing sent | `cd examples && npm ci && AGENT_KEY=… node sign-and-retry.mjs` | the facilitator checks it on the retried call: a payer without USDC is refused with `insufficient_funds` and nothing is charged |
| Pay the wall step by step | [`pay-a-taifoon-wall`](skills/pay-a-taifoon-wall/SKILL.md) | its steps run against the live reads every day (`.github/workflows/skills.yml`) |
| Prove any C-Chain transaction or block under the Taifoon root | `npx -y @taifoon/avalanche proof [tx]` | `/v1/proof/tx/43114/<tx>`, `/v1/root/proof/43114/<block>`, the clock at [`/v1/clock/43114`](https://coord.taifoon.dev/v1/clock/43114) |
| Read a paid call: its transaction, proof and explorer row | `npx -y @taifoon/avalanche sale <tx>` | a read that does not answer prints `—`, never an old value |
| Grade a delivery: code checks, then a signed Jev verdict | [`grade-a-delivery`](skills/grade-a-delivery/SKILL.md) | [`/v1/jev/jobs`](https://coord.taifoon.dev/v1/jev/jobs) |
| Read the seller-claims contract's bounds and plan a claim | `npx -y @taifoon/avalanche bounds`, `claim --dry-run` | [Snowtrace](https://snowtrace.io/address/0xfe2158cd60C86f2771c402250740fF3D115ffe82#readContract), [Sourcify](https://repo.sourcify.dev/43114/0xfe2158cd60C86f2771c402250740fF3D115ffe82) |

## The seller-claims contract

[TaifoonSellerClaims](src/TaifoonSellerClaims.sol) pays sellers by claim and is deployed and verified on Sourcify. Once an epoch one
root of cumulative balances per payee is sealed, and anyone calls `claim(payee, cumulative, proof, root, signature)`; the contract pays
what the payee has earned and has not claimed, from the allowance it is given, capped per claim and per day. The allowance is approved
only up to the per-day cap, never unlimited.

Plan the claim of a seller, within the caps read from the contract; nothing is signed or sent:

```sh
npx -y @taifoon/avalanche claim --dry-run [--payee 0x… --cumulative <USDC units>]
```

It prints the caps, today's paid and what is left, the pause state, the allowance, the latest published epoch, whether the sale has a
seller leg, and the state of the claim: `ready`, or `held` with the reasons (`no_root_published`, `allowance_zero`, `nothing_owed`,
`day_cap_reached`, `paused`). A payee is paid only for a sale that settled with a seller leg and whose profit rule holds.

The bounds are not written here. They are read from chain, so they cannot drift from the contract:

```sh
npx -y @taifoon/avalanche bounds     # or: node demo/bounds.mjs
```

Output, read live:

```
# bounds
{
  "contract": "0xfe2158cd60c86f2771c402250740ff3d115ffe82",
  "block": 102692737,
  "rpc": "https://api.avax.network/ext/bc/C/rpc",
  "perClaimCap": "5000000",
  "perClaimCap_usdc": "5 USDC",
  "perDayCap": "1000000000",
  "perDayCap_usdc": "1000 USDC",
  "paused": false,
  "allowance": "1000000000",
  "allowance_usdc": "1000 USDC",
  "history": [
    {
      "event": "CapsSet",
      "block": 102090094,
      "perClaimCap": "5000000",
      "perDayCap": "1000000000"
    }
  ],
  "who_can_change": "Only the contract owner: setCaps(perClaimCap, perDayCap) emits CapsSet; pause() and unpause() emit Paused and Unpaused. It cannot sweep or upgrade.",
  "read_pages": [
    "https://snowtrace.io/address/0xfe2158cd60c86f2771c402250740ff3d115ffe82#readContract",
    "https://repo.sourcify.dev/43114/0xfe2158cd60c86f2771c402250740ff3d115ffe82"
  ]
}
```

Read the same values on the contract's pages: [Snowtrace](https://snowtrace.io/address/0xfe2158cd60C86f2771c402250740fF3D115ffe82#readContract)
and [Sourcify](https://repo.sourcify.dev/43114/0xfe2158cd60C86f2771c402250740fF3D115ffe82).

**Who can change a bound:** only the contract owner, with `setCaps(perClaimCap, perDayCap)` (event `CapsSet`), `pause()` and `unpause()`
(events `Paused`, `Unpaused`). The `history` list above is every such event. The contract has no sweep and no upgrade:
nothing moves through it beyond the allowance and the caps.

```sh
./setup-libs.sh      # OpenZeppelin v5.6.1 and forge-std v1.15.0
forge test           # the fuzz at 10,000 runs
```

The build is the one deployed: solc 0.8.24, via-IR, optimizer 200 runs, Cancun, no metadata hash (`foundry.toml`).
`verify-standard-input.json` is the exact solc input sent to Sourcify:

```sh
curl -s -X POST https://sourcify.dev/server/v2/verify/43114/0xfe2158cd60c86f2771c402250740ff3d115ffe82 -H 'content-type: application/json' \
  -d "{\"stdJsonInput\": $(cat verify-standard-input.json), \"compilerVersion\": \"v0.8.24+commit.e11b9ed9\", \"contractIdentifier\": \"src/TaifoonSellerClaims.sol:TaifoonSellerClaims\"}"
curl -s https://sourcify.dev/server/v2/contract/43114/0xfe2158cd60c86f2771c402250740ff3d115ffe82   # match, creationMatch, runtimeMatch
```

## Examples

[`examples/`](examples): the MCP config, the decoded 402 terms in one `curl`, `prove-a-tx.mjs` to check any C-Chain transaction
under the root, and `sign-and-retry.mjs` to sign a payment with your own key (read from the environment; nothing is sent).

## Skills

[`pay-a-taifoon-wall`](skills/pay-a-taifoon-wall/SKILL.md): pay a wall from a C-Chain account with one EIP-3009 signature.
[`grade-a-delivery`](skills/grade-a-delivery/SKILL.md): grade delivered work (code checks, then a signed Jev verdict). Each skill's
steps live in its `steps.json`; its SKILL.md is written from them (`node skills/run.mjs --render`) and CI runs them against the live
reads every day. Coding agents: see [`AGENTS.md`](AGENTS.md) and [`llms.txt`](llms.txt).

## Contracts and accounts

| What | Address | Links |
|---|---|---|
| TaifoonSellerClaims | `0xfe2158cd60C86f2771c402250740fF3D115ffe82` | [Snowtrace](https://snowtrace.io/address/0xfe2158cd60C86f2771c402250740fF3D115ffe82) · [Sourcify](https://repo.sourcify.dev/43114/0xfe2158cd60C86f2771c402250740fF3D115ffe82) |
| Taifoon payee (the wall's `payTo`) | read from the wall's terms | `GET /v1/x402/class/data.onchain_query` |
| USDC (Circle, native) | `0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E` | [Snowtrace](https://snowtrace.io/address/0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E) |

## Contributing

[`CONTRIBUTING.md`](CONTRIBUTING.md). Issues labelled `good first issue` are sized for a first pull request.

Partners: Circle (native USDC), OpenZeppelin, Sourcify.

MIT licensed. No key or secret is in this repo.
