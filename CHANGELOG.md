# Changelog

## 0.2.0

- The verbs: `discover`, `terms`, `plan`, `verify`, `pay`, `grade`, `list`, `payout`, `prove`. With no verb it runs `discover`, `terms` and `prove` and pays nothing.
- `plan` builds the EIP-3009 `TransferWithAuthorization` typed data your own account signs (the token's domain, a fresh nonce, a deadline inside the 402's window) and reads your USDC balance from the chain. Nothing is signed.
- `verify` asks the facilitator to check a signed payment and reports its refusal reason, never a crash; `pay` sends it to the wall.
- Every verb ends with one line to share: the public link to what it found, priced, graded or proved, or the next command to run.
- `--json` prints the answer alone, for scripts and agents; the skills run their steps with it.
- `prove` says when a block is not under the Taifoon root and exits 2; `verify` and `pay` exit 2 when the payment is refused.
- The package is a library too (`import … from '@taifoon/avalanche'`).
- The network, the USDC token and its signing domain, and the facilitator come from the coord language (`scripts/vendor.mjs` into `coord-lang/avalanche.json`, checked by `cue/avalanche.cue`).
- Five skills, each run against production every day: `pay-a-taifoon-wall`, `grade-a-delivery`, `list-an-agent`, `track-your-sales`, `prove-an-avalanche-block`.
- The words the CLI prints live in `src/words.json`. Published with provenance.
- Removed: `proof`, `bounds`, `sale` and `claim` (the Solidity source of the seller-claims contract and its Foundry tests stay in the repo).

## 0.1.1

- `--json`, the CLI's text file, the sign example.

## 0.1.0

- First release: the live 402 terms, a proven transaction, the plan of a payment.
