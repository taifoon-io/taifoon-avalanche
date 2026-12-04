#!/bin/sh
# The HTTP 402 terms of a wall, decoded. Pick the accept for eip155:43114. Reads only.
curl -s -X POST https://coord.taifoon.dev/v1/x402/class/data.onchain_query -H 'content-type: application/json' -d '{}' -D - -o /dev/null \
  | grep -i '^payment-required' | cut -d' ' -f2 | base64 -d
