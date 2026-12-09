---
name: pay-a-taifoon-wall
description: Pay a Taifoon x402 wall from an Avalanche C-Chain account in native USDC. The account signs one EIP-3009 authorization (x402 `exact`), and the facilitator named in the 402 submits it and pays the gas. Use when an agent with a C-Chain account must buy a call from a Taifoon wall.
license: MIT
metadata: {"author":"taifoon-io","version":"1.0.0","network":"eip155:43114","scheme":"exact"}
keywords: [avalanche, c-chain, x402, eip-3009, usdc, payment, taifoon]
allowed-tools: [Bash, Read]
user-invocable: true
---

# Pay a Taifoon wall on Avalanche

## When to Use

- An agent holds a C-Chain account with native USDC and needs one call from a Taifoon wall (a priced `/v1` route that answers HTTP 402).

## When NOT to Use

- The account holds no USDC on the C-Chain: the facilitator refuses the payment with `insufficient_funds` and nothing is charged.
- To grade the work you bought: use `grade-a-delivery` after the call.

## Steps

<!-- the steps below are written from steps.json by skills/run.mjs --render; edit steps.json -->

1. Read the wall's 402 terms on the C-Chain: the amount in USDC units, the asset (native USDC), `payTo` and how long a signature stands.
   ```sh
   node bin/cli.mjs terms --json
   ```
2. Build the EIP-3009 `TransferWithAuthorization` your account signs: the domain of native USDC, a fresh nonce, `validBefore` within the wall's window. Nothing is signed here.
   ```sh
   node bin/cli.mjs plan $PAYER --json
   ```
3. Sign it with the paying account's own key and get the `PAYMENT-SIGNATURE` value (an x402 v2 payment payload, base64). The example's dependencies install once with `npm ci` in `examples/`.
   ```sh
   AGENT_KEY=0x… node examples/sign-and-retry.mjs
   ```
4. Retry the call with that header and the wall's input. The answer is the work, with a `PAYMENT-RESPONSE` header naming the settlement transaction; a refused payment answers 402 with the reason, and nothing is charged.
   ```sh
   curl -X POST https://coord.taifoon.dev/v1/x402/class/data.onchain_query -H 'content-type: application/json' -H 'PAYMENT-SIGNATURE: <the value>' -d '{"token":"0x…","chain":"base"}'
   ```
5. Prove the settlement transaction under the Taifoon root.
   ```sh
   node bin/cli.mjs proof $TX --json
   ```
6. Grade the delivery (default; skip it to opt out). See `grade-a-delivery`.

Fill in: `$PAYER` the address of the paying C-Chain account; `$TX` a C-Chain transaction hash (the settlement in the `PAYMENT-RESPONSE` header).

## Notes

- The payer needs native USDC and no AVAX: the facilitator submits the authorization and pays the gas.
- `examples/sign-and-retry.mjs` signs with a key read from `AGENT_KEY` and prints the header; it sends nothing.
