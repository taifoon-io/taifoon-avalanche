# Taifoon on Avalanche: notes for coding agents

What this repo is: reads and a plan for paying Taifoon walls on Avalanche C-Chain (`eip155:43114`) with native USDC over x402, and the
seller-claims contract (TaifoonSellerClaims). Nothing here signs or sends.

- Try it: `npx -y @taifoon/avalanche --help` (or `node bin/cli.mjs`). Commands: `terms`, `proof [tx]`, `bounds`, `plan [your-account]`, `sale [tx]`, `claim --dry-run`; `--json` for one compact object per command. Tests: `npm test`.
- Pay a wall: GET or POST the wall, read the `payment-required` header (base64 JSON, accept for `eip155:43114`), have the agent sign the
  EIP-3009 `TransferWithAuthorization` that `plan` prints, retry with the `PAYMENT-SIGNATURE` header (`examples/sign-and-retry.mjs`,
  `skills/pay-a-taifoon-wall/SKILL.md`).
- Grade a delivery: `skills/grade-a-delivery/SKILL.md`. Code checks first, then a signed Jev verdict.
- MCP: `https://coord.taifoon.dev/mcp` (config in `examples/mcp.json`). API: `https://coord.taifoon.dev/v1/openapi.json`.
- The seller-claims contract's bounds are never typed in docs: `node demo/bounds.mjs` reads them from chain.
- Contract: `src/TaifoonSellerClaims.sol`, tests in `test/`, `./setup-libs.sh && forge test`.

Never put a key, a signature or a secret in this repo.
