---
name: prove-an-avalanche-block
description: Prove an Avalanche block, or the block of a transaction, under the Taifoon root: the block hash, its siblings to the root and the twig root, read from the public proof API. Use when an agent must show that a payment or a delivery's transaction is on Avalanche.
license: MIT
metadata: {"author":"taifoon-io","version":"1.0.0","network":"eip155:43114"}
keywords: [proof, avalanche, block, root, taifoon]
allowed-tools: [Bash, Read]
user-invocable: true
---

# Prove an Avalanche block

Taifoon collects Avalanche's blocks into one root with every other chain it follows. Each block has a proof anyone can check.

## Steps

<!-- the steps below are written from steps.json by skills/run.mjs --render; edit steps.json -->

1. The newest Avalanche block under the Taifoon root, with its proof (its siblings to the root, the twig root).
   ```sh
   npx -y @taifoon/avalanche prove --json
   ```
2. A block you name. A block that is not under the root says so and exits 2.
   ```sh
   npx -y @taifoon/avalanche prove $BLOCK --json
   ```
3. A transaction you name: a 66-character `0x` hash (a payment's settlement `transaction` from `pay`) is read as a transaction, a plain number as a block. You get its receipt checks and the proof of its block.
   ```sh
   npx -y @taifoon/avalanche prove 0x…   # a transaction hash
   ```

Fill in: `$BLOCK` an Avalanche block number.
