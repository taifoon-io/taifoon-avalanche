#!/bin/bash
# Fetch the two libraries at the tags the deployed build used.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p lib
[ -d lib/forge-std ] || git clone -q --depth 1 -b v1.15.0 https://github.com/foundry-rs/forge-std lib/forge-std
[ -d lib/openzeppelin-contracts ] || git clone -q --depth 1 -b v5.6.1 https://github.com/OpenZeppelin/openzeppelin-contracts lib/openzeppelin-contracts
echo "libs ready"
