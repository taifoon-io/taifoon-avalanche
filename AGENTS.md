# Taifoon on Avalanche: notes for coding agents

What this repo is: the SDK (`src/index.mjs`) and CLI (`bin/cli.mjs`, `taifoon-avalanche`) for paying Taifoon x402 walls on Avalanche
C-Chain (`eip155:43114`) in native USDC with one EIP-3009 authorization (`exact`), reading grades, listing an agent, reading payouts and
proving Avalanche blocks under the Taifoon root. Nothing here holds a key: the payer signs with its own account, and the wall settles
through the facilitator its 402 names. `src/TaifoonSellerClaims.sol` and its Foundry tests (`test/*.t.sol`) are the source of a claims contract.

- Try it: `node bin/cli.mjs` (the demo pays nothing). Commands: `discover`, `terms`, `plan <payer>`, `verify`, `pay`, `grade`, `list`,
  `payout`, `prove`. `node bin/cli.mjs help` lists them; `--json` prints the answer alone. Every word the CLI prints is in
  `src/words.json`; `bin/cli.mjs` holds no sentence.
- Tests: `npm test` (offline, the typed data held to viem's), `npm run test:live` (reads Avalanche and the public endpoints),
  `./setup-libs.sh && forge test` (the contract).
- Skills: `node skills/run.mjs <skill>` runs a skill's steps live; `node skills/run.mjs --render` writes each SKILL.md from its
  `steps.json`. Edit `steps.json`, never the rendered Steps section.
- Values: the network, token, signing domain and facilitator come only from `coord-lang/avalanche.json` (`scripts/vendor.mjs`, checked by
  `cue vet -c cue/avalanche.cue coord-lang/avalanche.json`). Never type a network, a token or an address in `src/` or `bin/`.
- Guard: `node bin/public-check.mjs` refuses an address of ours or a funding word beside an account word.
- MCP: `https://coord.taifoon.dev/mcp` (`examples/mcp.json`). API: `https://coord.taifoon.dev/v1/openapi.json`.

Never put a key, a signature or a secret in this repo.
