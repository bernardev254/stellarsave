#!/usr/bin/env bash
set -euo pipefail

if ! command -v stellar >/dev/null 2>&1; then
  echo "Error: stellar CLI is not installed." >&2
  echo "Install it with: cargo install --locked stellar-cli" >&2
  exit 1
fi

rustup target add wasm32v1-none >/dev/null

stellar contract build --manifest-path contracts/savings/Cargo.toml

WASM="target/wasm32v1-none/release/stellarsave_savings.wasm"
if [[ -f "$WASM" ]]; then
  echo ""
  echo "Build complete: $WASM"
fi
