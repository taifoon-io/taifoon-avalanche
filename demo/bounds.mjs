#!/usr/bin/env node
process.argv.splice(2, 0, "bounds");
await import("../bin/cli.mjs");
