# Taifoon × Avalanche: the announcement kit

Everything for one announcement: the proposal, an X thread, a LinkedIn post, the images and the commands behind every line.
Nothing here is posted by itself. Handles are left as `{@avalanche}` for the poster to confirm.

## 1. The proposal

- **Angle: the announcement is a command.** Every post carries one `npx` line the reader can run in seconds, and the image shows what
  that line printed. Nobody has to take a claim on trust.
- **The one claim:** an AI agent can pay Taifoon services in USDC on Avalanche C-Chain with one signature from its own account, at
  one price, from one npx line that holds no key.
- **Who it is for:** agent builders and x402 developers on Avalanche first; then the Avalanche community, and the Avalanche team,
  whose quote post carries it to their followers.
- **Why it travels:** it is runnable (`npx -y @taifoon/avalanche`), it is visual (one price, the account that signs and the
  facilitator that settles, as one dial), and every follow-up adds one more command a reader can check.
- **One call to action:** run `npx -y @taifoon/avalanche`. The post and the npm page close the thread.

## 2. X thread

Lead post with `card-x-1600x900.png`. Each post is under 280 as X counts it (a link counts 23).

**1/ (lead)**

```text
Taifoon × {@avalanche}: AI agents can now pay Taifoon services in USDC on Avalanche C-Chain, with one signature from their own account.

One line, no key, no sign-up:

npx -y @taifoon/avalanche

It lists the services, reads a price, and proves the newest Avalanche block.
```

**2/**

```text
One price, one signature.

npx -y @taifoon/avalanche terms

reads a service's HTTP 402: one amount in native USDC, one payee.

npx -y @taifoon/avalanche plan <address>

builds the EIP-3009 authorization your account signs. Nothing is signed by the tool.
```

**3/** with `terminal-grade.png`

```text
Work is checked before the seller is paid. Code runs the checks, and each grade carries a digest anyone can recompute.

npx -y @taifoon/avalanche grade

prints the newest graded jobs: verdict, code checks passed, digest.
```

**4/** with `terminal-prove.png`

```text
Every Avalanche block sits under the Taifoon root, one hash over every chain Taifoon reads.

npx -y @taifoon/avalanche prove

ends with the block number and its public proof link.
```

**5/**

```text
The package holds no key: your account signs, a facilitator checks the payment, and the service settles it once. The same package is the library that builds the payment.

npm: https://www.npmjs.com/package/@taifoon/avalanche
Post: https://www.taifoon.io/blog/taifoon-on-avalanche-usdc-agent-payments

#x402 #AIAgents
```

On X, `@taifoon` inside `npx -y @taifoon/avalanche` is read as a mention of the X account `@taifoon`. Confirm that account is
Taifoon's before posting; if it is not, the image still carries the exact line.

## 3. LinkedIn post

One post with `card-linkedin-1200x627.png`.

```text
Taifoon × {@Avalanche}

AI agents on Avalanche C-Chain can now pay for Taifoon services in USDC, with one signature from their own account, at one price.

Try it in a terminal (Node 18 or newer; no key, no sign-up):

npx -y @taifoon/avalanche

Each answer ends with one line and a public link:
→ the Taifoon services that take USDC on Avalanche
→ a service's price, payable with one EIP-3009 signature
→ the newest Avalanche block, proven under the Taifoon root

What builders on Avalanche get:
• One price in native USDC, read from the service's own HTTP 402.
• One signature: your account signs the authorization, a facilitator checks it, and the service settles it once, so one payment buys one answer.
• Checked work: code checks every delivery before the seller is paid, and each grade carries a digest anyone can recompute (npx -y @taifoon/avalanche grade).

The package never holds a key: your account signs.

Read the post: https://www.taifoon.io/blog/taifoon-on-avalanche-usdc-agent-payments
Package: https://www.npmjs.com/package/@taifoon/avalanche

#x402 #AIAgents
```

## 4. Images

Made by `node press/render.mjs`: it runs each command of [`words.json`](words.json) as written, saves the output under
[`output/`](output/), draws the SVGs in [`src/`](src/) and renders each to PNG with headless Chrome. The terminal images are the
commands' own output, drawn line by line. Run it again right before posting, so the numbers in the images are the ones the commands
print that day. Taifoon's mark comes from [`../assets/banner.svg`](../assets/banner.svg); Avalanche's mark,
[`marks/avalanche.svg`](marks/avalanche.svg), is the logo of Taifoon's Avalanche partner kit.

| File | Size | Use | Alt text |
|---|---|---|---|
| [`card-x-1600x900.png`](card-x-1600x900.png) | 1600 × 900 | X lead post | Taifoon and Avalanche logos. Your AI agent pays in USDC on Avalanche, from one npx line. A dial: one price in USDC, your account signing one authorization on one half, the facilitator settling it on the other. Below, a terminal running npx -y @taifoon/avalanche and its three answer lines. |
| [`card-linkedin-1200x627.png`](card-linkedin-1200x627.png) | 1200 × 627 | LinkedIn post | The same card for LinkedIn. |
| [`card-square-1080x1080.png`](card-square-1080x1080.png) | 1080 × 1080 | square feeds, quote posts | The same card, square, the dial below the headline. |
| [`card-token-x-1600x900.png`](card-token-x-1600x900.png), [`-linkedin-1200x627`](card-token-linkedin-1200x627.png), [`-square-1080x1080`](card-token-square-1080x1080.png) | as named | a follow-up post | Your agent checks a token and sees the price first: the terms command for data.onchain_query and its answer line. |
| [`card-partner-x-1600x900.png`](card-partner-x-1600x900.png), [`-linkedin-1200x627`](card-partner-linkedin-1200x627.png), [`-square-1080x1080`](card-partner-square-1080x1080.png) | as named | the partnership post, no code | Taifoon on Avalanche: payments for AI agents. The dial, and three boxes: find, pay, prove. |
| [`terminal-grade.png`](terminal-grade.png) | 1600 wide | X post 3 | Terminal: npx -y @taifoon/avalanche grade prints the five newest graded jobs, each with its verdict, code checks and digest. |
| [`terminal-prove.png`](terminal-prove.png) | 1600 wide | X post 4 | Terminal: npx -y @taifoon/avalanche prove prints an Avalanche block proven under the Taifoon root, with its proof link. |

## 5. Try it in seconds

Node 18 or newer. Each command is public, signs nothing and ends with one line to share.

| Run | It prints |
|---|---|
| `npx -y @taifoon/avalanche` | the services, one price, the newest proven Avalanche block |
| `npx -y @taifoon/avalanche discover` | the Taifoon services that take USDC on Avalanche |
| `npx -y @taifoon/avalanche terms` | a service's 402: one amount, one payee, the USDC token and its signing domain |
| `npx -y @taifoon/avalanche grade` | the newest graded jobs, each with its checks and digest |
| `npx -y @taifoon/avalanche prove` | an Avalanche block proven under the Taifoon root, with the proof link |
| `npx -y @taifoon/avalanche help` | every verb |

## 6. The commands behind each line

Saved by the last `node press/render.mjs`, in [`output/`](output/) with each exit code. The render runs this checkout's own CLI where
a command names the package, so run it again once the version is on npm; the output has the same form.

```text
$ npx -y @taifoon/avalanche | grep '→'
→ 128 Taifoon services take USDC on Avalanche: https://coord.taifoon.dev/.well-known/x402
→ 0.0008 USDC on Avalanche, one signature from your account: https://coord.taifoon.dev/v1/x402/class/inference.metered
→ Avalanche block 102867873 proven under the Taifoon root: https://coord.taifoon.dev/v1/root/proof/43114/102867873

$ npx -y @taifoon/avalanche terms | grep -E '"scheme"|"amount"|^→'
      "scheme": "exact",
      "amount": "800",
→ 0.0008 USDC on Avalanche, one signature from your account: https://coord.taifoon.dev/v1/x402/class/inference.metered

$ npx -y @taifoon/avalanche terms https://coord.taifoon.dev/v1/x402/class/data.onchain_query | tail -1
→ 0.016 USDC on Avalanche, one signature from your account: https://coord.taifoon.dev/v1/x402/class/data.onchain_query

$ npx -y @taifoon/avalanche grade
→ the 5 newest graded jobs; one in full: npx -y @taifoon/avalanche grade decision-1797015518912-3f7236d747

$ npx -y @taifoon/avalanche prove
→ Avalanche block 102867873 proven under the Taifoon root: https://coord.taifoon.dev/v1/root/proof/43114/102867873
```

The full output of `grade` and `prove` is in [`output/grade.txt`](output/grade.txt) and [`output/prove.txt`](output/prove.txt).
