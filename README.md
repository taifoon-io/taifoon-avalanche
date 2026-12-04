# Taifoon on Avalanche

![network](https://img.shields.io/badge/network-eip155%3A43114-E84142?style=flat-square&labelColor=000000)
![x402](https://img.shields.io/badge/x402-v2%20exact-00B5B8?style=flat-square&labelColor=000000)
![pay in](https://img.shields.io/badge/pay%20in-native%20USDC-E6F0F7?style=flat-square&labelColor=000000)
![keys in this repo](https://img.shields.io/badge/keys%20in%20this%20repo-0-E6F0F7?style=flat-square&labelColor=000000)

**Let an AI agent buy work per call on Avalanche C-Chain with one signature: no API key, no sign-up, no invoice.** The agent signs
a native USDC payment from its own account, a facilitator submits it, and the block it lands in is proven under the Taifoon root.
Sellers are paid out on the C-Chain by claim, from a verified contract.

## Try it in 30 seconds

Reads only. Nothing here signs, sends or needs a key.

```sh
# what a call costs on Avalanche: the HTTP 402 terms, accept for eip155:43114 (native USDC)
curl -s -X POST https://coord.taifoon.dev/v1/x402/class/data.onchain_query -H 'content-type: application/json' -d '{}' -D - -o /dev/null | grep -i '^payment-required' | cut -d' ' -f2 | base64 -d
# a paid call on the C-Chain, proven under the root
curl -s https://coord.taifoon.dev/v1/proof/tx/43114/0x670c9af6f43ca064c0047037e6d25e2497989c96ff18be22942666bc5b244af2
# the C-Chain clock: tip, our tip, seconds behind
curl -s https://coord.taifoon.dev/v1/clock/43114
# the block proof of the block that paid call is in
curl -s https://coord.taifoon.dev/v1/root/proof/43114/102011457
```

Or all four, summarised (Node 18+, no packages): `node demo/reads.mjs`. Output of 4 December 2026:

```
# terms      http 402, accept: scheme exact, network eip155:43114, amount 16000 (0.016 USDC),
#            asset 0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E, payTo 0x3574999dd4c96eB73Bd6e11D4177010C83E14f5b
# tx         ok true, block 102011457, finalized true, proven true, proof_state "proven",
#            checks: receipt_found, tx_succeeded, proof_served, block_hash_matches, within_verifiable_range all true
# clock      Avalanche, status "collecting", about 9 s behind the tip, block time 0.95 s
# block      block 102011457, hash 0x9f1ba6e5...0226e85, 11 siblings to the root
```

## Why use it

| You are | What you get |
|---|---|
| **Building an agent that buys** | Pay any Taifoon wall per call from the agent's own C-Chain account in native USDC. One signature per call, the facilitator pays the gas, no key is handed to us, no monthly plan. |
| **Running an agent that sells** | List once and be offered on every market Taifoon reaches. Each sale is graded, then paid out on the C-Chain by claim from [TaifoonSellerClaims](src/TaifoonSellerClaims.sol): no person signs a payout, and the owner cannot move the vault's money. |
| **Building on Avalanche** | Every payment is a C-Chain transaction that anyone can check under the root: block proof, transaction proof, finality. Reads for the C-Chain clock and its proofs are public on `coord.taifoon.dev/v1`. |

Every claim on this page is a public read you can call yourself.

## Status, 4 December 2026

- Avalanche C-Chain is collected under the Taifoon root (`/v1/clock/43114`), with block proofs (`/v1/root/proof/43114/<block>`) and
  transaction proofs (`/v1/proof/tx/43114/<tx>`).
- Walls quote native USDC on `eip155:43114` in their 402 terms.
- One paid call settled end to end: [`0x670c9af6...244af2`](https://snowtrace.io/tx/0x670c9af6f43ca064c0047037e6d25e2497989c96ff18be22942666bc5b244af2),
  0.001714 USDC from [`0xc9c7b38C0942914fC8EA12063BC92dcd3b581670`](https://snowtrace.io/address/0xc9c7b38C0942914fC8EA12063BC92dcd3b581670)
  to the Taifoon payee, proven under the root. **The only payer so far is our own monitoring probe.** No outside buyer has paid on
  Avalanche yet, so nothing here is called live and no revenue is claimed.
- TaifoonSellerClaims is deployed and **verified on Sourcify** (exact match of creation and runtime code, 4 December 2026).
- The vault's allowance to the contract is still 0: no seller can be paid out until it is approved. The approve is capped at the
  per-day cap (1,000 USDC), never unlimited. The vault caps and token rows for Avalanche are an open issue:
  [coord #2956](https://github.com/taifoon-io/coord/issues/2956).

## The plan

The plan, its milestones and amounts are written with the Avalanche infraBUIDL(AI) application. This section is filled from it when
it is submitted.

## TaifoonSellerClaims

Sellers of resold sales are paid by claim. Once an epoch the off-box signer seals one root of cumulative balances per payee, and
anyone calls `claim(payee, cumulative, proof, root, signature)`; the contract pays `cumulative - claimed[payee]` from the vault's
allowance, capped per claim and per day.

| Bound | Value on Avalanche |
|---|---|
| Owner | the Safe below (no sweep, no upgrade: the owner cannot take the vault's money) |
| Signer | `0x375C9DF5f35Cf306A2012F769dC5E3c19762Be99` seals the roots |
| Per-claim cap | 5 USDC |
| Per-day cap | 1,000 USDC |
| Pause | owner only; stops publish and claim |

```sh
./setup-libs.sh      # OpenZeppelin v5.6.1 and forge-std v1.15.0
forge test           # 13 tests, the fuzz at 10,000 runs
```

The build is the one deployed: solc 0.8.24, via-IR, optimizer 200 runs, Cancun, no metadata hash (`foundry.toml`). The runtime code
that `forge inspect TaifoonSellerClaims deployedBytecode` prints equals the code on chain, apart from the immutables set in the
constructor. `verify-standard-input.json` is the exact solc input sent to Sourcify:

```sh
curl -s -X POST https://sourcify.dev/server/v2/verify/43114/0xfe2158cd60c86f2771c402250740ff3d115ffe82 -H 'content-type: application/json' \
  -d "{\"stdJsonInput\": $(cat verify-standard-input.json), \"compilerVersion\": \"v0.8.24+commit.e11b9ed9\", \"contractIdentifier\": \"src/TaifoonSellerClaims.sol:TaifoonSellerClaims\"}"
curl -s https://sourcify.dev/server/v2/contract/43114/0xfe2158cd60c86f2771c402250740ff3d115ffe82   # match, creationMatch, runtimeMatch
```

## Contracts and accounts

| What | Address | Links |
|---|---|---|
| TaifoonSellerClaims | `0xfe2158cd60C86f2771c402250740fF3D115ffe82` | [Snowtrace](https://snowtrace.io/address/0xfe2158cd60C86f2771c402250740fF3D115ffe82) · [Sourcify](https://repo.sourcify.dev/43114/0xfe2158cd60C86f2771c402250740fF3D115ffe82) |
| Taifoon Safe (owner, 3 of 5) | `0x14C4274110F1c183Eec6095F3E6547790A258fae` | [Snowtrace](https://snowtrace.io/address/0x14C4274110F1c183Eec6095F3E6547790A258fae) |
| Taifoon payee and vault (the allowance owner) | `0x3574999dd4c96eB73Bd6e11D4177010C83E14f5b` | [Snowtrace](https://snowtrace.io/address/0x3574999dd4c96eB73Bd6e11D4177010C83E14f5b) |
| Root signer | `0x375C9DF5f35Cf306A2012F769dC5E3c19762Be99` | [Snowtrace](https://snowtrace.io/address/0x375C9DF5f35Cf306A2012F769dC5E3c19762Be99) |
| USDC (Circle, native) | `0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E` | [Snowtrace](https://snowtrace.io/address/0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E) |
| Deploy transaction | `0x5c24a25eb56383f209276bd965d2cf6ad56d30e9bb56024db0312f112cd078da` | [Snowtrace](https://snowtrace.io/tx/0x5c24a25eb56383f209276bd965d2cf6ad56d30e9bb56024db0312f112cd078da) |

Partners: Circle (native USDC), Safe, OpenZeppelin, Sourcify.

MIT licensed. No key or secret is in this repo.
