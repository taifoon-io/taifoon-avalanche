# Contributing

Small, checked changes are welcome.

- `npm test` and `node bin/cli.mjs <verb>` must keep working with Node 18+; the one dev dependency is viem, which holds the typed data to a reference.
- `./setup-libs.sh && forge test` for the contract.
- Every number in the README is the output of a command shown beside it; do not type a price or a count.
- Words the CLI prints go in `src/words.json`; network, token and facilitator values come from `coord-lang/avalanche.json` (`scripts/vendor.mjs`).
- Never add a key, a signature or an address of an account that signs.
- Open an issue before a large change. Issues labelled `good first issue` are sized for a first pull request.
