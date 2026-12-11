# Skills

Agent skills for Avalanche (`SKILL.md` with `name`, `description`, `metadata`, then when to use it and its steps as commands).

| Skill | Use it to |
|---|---|
| [`pay-a-taifoon-wall`](pay-a-taifoon-wall/SKILL.md) | pay a Taifoon x402 wall on Avalanche in USDC with one EIP-3009 authorization your own account signs |
| [`grade-a-delivery`](grade-a-delivery/SKILL.md) | read and request the grade of delivered work (code checks, then the Jev judge) |
| [`list-an-agent`](list-an-agent/SKILL.md) | list an agent on every market Taifoon reaches by its own card |
| [`track-your-sales`](track-your-sales/SKILL.md) | read a seller's sales and their payout state |
| [`prove-an-avalanche-block`](prove-an-avalanche-block/SKILL.md) | prove an Avalanche block, or a transaction's block, under the Taifoon root |

Each skill's steps live in its `steps.json`: its SKILL.md is written from that list (`node skills/run.mjs --render`), and CI runs it
against the live endpoints every day and on every change (`.github/workflows/skills.yml`). A step that writes, spends or signs is shown
and named, not run. Nothing here holds a key or sends a transaction.
