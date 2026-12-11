---
name: pay-a-taifoon-wall
description: Pay a Taifoon x402 wall on Avalanche C-Chain in native USDC. Your own account signs one EIP-3009 authorization (x402 `exact`); the facilitator checks it and the wall settles it. Use when an agent with a C-Chain account must buy a call from a Taifoon wall.
license: MIT
metadata: {"author":"taifoon-io","version":"1.0.0","network":"eip155:43114","scheme":"exact"}
keywords: [avalanche, c-chain, x402, eip-3009, usdc, payment, taifoon]
allowed-tools: [Bash, Read]
user-invocable: true
---

# Pay a Taifoon wall on Avalanche

Use it when an agent holds native USDC on the C-Chain and needs one call from a Taifoon wall (a priced route that answers HTTP 402).
Do not use it to create or fund an account: that is your wallet's job. Nothing in this repo holds a key or signs.

## Steps

<!-- the steps below are written from steps.json by skills/run.mjs --render; edit steps.json -->

Node 18 or newer. Every command runs with npx; nothing to install. Nothing here holds a key or signs.

1. Find the services that take a payment on Avalanche. Each `resource` is a service URL you can pass to the next steps.
   ```sh
   npx -y @taifoon/avalanche discover --json
   ```
2. Read a service's price without paying. With no URL it reads the first service of step 1; to read another, add a `resource` from step 1 after the verb: `npx -y @taifoon/avalanche terms https://coord.taifoon.dev/v1/x402/class/<class>`. The entry is checked: the network, the USDC token, its signing domain and the window.
   ```sh
   npx -y @taifoon/avalanche terms --json
   ```
3. Plan the payment for the same service (`plan $PAYER <url>`; no URL is the service of step 2): the EIP-3009 `TransferWithAuthorization` typed data, with a fresh nonce and a deadline inside the service's window, and your USDC balance read from the chain. Your account signs `plan.typedData` (viem or ethers `signTypedData`); nothing is signed here.
   ```sh
   npx -y @taifoon/avalanche plan $PAYER --json
   ```
4. Sign it with the paying account's own key. The example reads the key from `AGENT_KEY`, writes `authorization.json` (the signature and the authorization) and prints the `PAYMENT-SIGNATURE` value; it sends nothing.
   ```sh
   AGENT_KEY=0x… node examples/sign-and-retry.mjs
   ```
5. Have the facilitator check your signed payment. It changes nothing and settles nothing. It answers `isValid`: when true, the last line names the `pay` command to run next; when false, it names the refusal reason and exits 2. Here an unsigned example shows the refusal.
   ```sh
   npx -y @taifoon/avalanche verify --signed examples/unsigned-authorization.json --json
   ```
6. Send the signed payment with the request body the service expects. The service settles it and answers with the work; the last line names the command that proves the payment.
   ```sh
   npx -y @taifoon/avalanche pay --signed authorization.json --body '{"messages":[{"role":"user","content":"hi"}]}'
   ```

Fill in: `$PAYER` your paying address on Avalanche C-Chain (the account that holds the USDC and signs).

## Notes

- The payer needs native USDC and no AVAX: the facilitator submits the authorization and pays the gas.
- An account with too little USDC is refused at `verify`, and nothing is charged.
- To grade the work you bought, use `grade-a-delivery`; to prove the settlement, use `prove-an-avalanche-block`.
