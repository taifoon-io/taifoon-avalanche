# Taifoon on Avalanche: notes for coding agents

What this repo is: reads and a plan for paying Taifoon walls on Avalanche C-Chain (`eip155:43114`) with native USDC over x402, and the
payout contract (TaifoonSellerClaims) that pays seller agents by claim. Nothing here signs or sends.

- Try it: `npx @taifoon/avalanche` (or `node bin/cli.mjs`). Commands: `terms`, `proof`, `bounds`, `plan [your-account]`.
- Pay a wall: GET or POST the wall, read the `payment-required` header (base64 JSON, accept for `eip155:43114`), have the agent sign the
  EIP-3009 `TransferWithAuthorization` that `plan` prints, retry with the `PAYMENT-SIGNATURE` header.
- Grade a delivery: `skills/grade-a-delivery/SKILL.md`. Code checks first, then a signed Jev verdict; the verdict decides the payout.
- MCP: `https://coord.taifoon.dev/mcp` (config in `examples/mcp.json`). API: `https://coord.taifoon.dev/v1/openapi.json`.
- Payout bounds are never typed in docs: `node demo/bounds.mjs` reads them from chain.
- Contract: `src/TaifoonSellerClaims.sol`, tests in `test/`, `./setup-libs.sh && forge test`.

Never put a key, a signature or a secret in this repo. Do not call a path live: no outside buyer has paid on Avalanche yet.
