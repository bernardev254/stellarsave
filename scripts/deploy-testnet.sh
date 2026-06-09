#!/usr/bin/env bash
set -euo pipefail

ACCOUNT="${STELLAR_ACCOUNT:-alice}"
NETWORK="${STELLAR_NETWORK:-testnet}"
RPC_URL="${STELLAR_RPC_URL:-https://soroban-rpc.testnet.stellar.gateway.fm}"
PASSPHRASE="${STELLAR_NETWORK_PASSPHRASE:-Test SDF Network ; September 2015}"
ALIAS="${STELLARSAVE_ALIAS:-stellarsave}"
WASM="target/wasm32v1-none/release/stellarsave_savings.wasm"
ENV_OUT="${ENV_OUT:-.env.deployed}"

if ! command -v stellar >/dev/null 2>&1; then
  echo "Error: stellar CLI is not installed." >&2
  echo "Install it with: cargo install --locked stellar-cli" >&2
  exit 1
fi

if ! stellar keys address "$ACCOUNT" >/dev/null 2>&1; then
  echo "Creating and funding Stellar testnet identity: $ACCOUNT"
  stellar keys generate "$ACCOUNT" --network "$NETWORK" --fund || true
fi

ADMIN_ADDRESS=$(stellar keys address "$ACCOUNT")

echo "Using account: $ACCOUNT"
echo "Admin address: $ADMIN_ADDRESS"
echo "RPC URL: $RPC_URL"
echo ""

# Funding is harmless on testnet if Friendbot is available. If it fails, deployment may
# still work when the account was already funded.
stellar keys fund "$ACCOUNT" --network "$NETWORK" >/dev/null 2>&1 || true

./scripts/build-contract.sh

TOKEN_ID=$(stellar contract id asset \
  --asset native \
  --rpc-url "$RPC_URL" \
  --network-passphrase "$PASSPHRASE")

echo "Native XLM token contract: $TOKEN_ID"

CONTRACT_ID=$(stellar contract deploy \
  --wasm "$WASM" \
  --source-account "$ACCOUNT" \
  --rpc-url "$RPC_URL" \
  --network-passphrase "$PASSPHRASE" \
  --alias "$ALIAS")

echo "StellarSave contract: $CONTRACT_ID"

echo "Initializing contract..."
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source-account "$ACCOUNT" \
  --rpc-url "$RPC_URL" \
  --network-passphrase "$PASSPHRASE" \
  --send=yes \
  -- \
  initialize \
  --admin "$ADMIN_ADDRESS" \
  --token "$TOKEN_ID"

cat > "$ENV_OUT" <<ENVEOF
VITE_APP_NAME=StellarSave
VITE_STELLAR_NETWORK=$NETWORK
VITE_STELLAR_NETWORK_PASSPHRASE=$PASSPHRASE
VITE_STELLAR_RPC_URL=$RPC_URL
VITE_STELLAR_HORIZON_URL=https://horizon-testnet.stellar.org
VITE_STELLARSAVE_CONTRACT_ID=$CONTRACT_ID
VITE_STELLARSAVE_TOKEN_ID=$TOKEN_ID
VITE_TOKEN_SYMBOL=XLM
VITE_TOKEN_DECIMALS=7
ENVEOF

echo ""
echo "Deployment complete"
echo "Contract ID: $CONTRACT_ID"
echo "Token ID:    $TOKEN_ID"
echo "Admin:       $ADMIN_ADDRESS"
echo "Env file:    $ENV_OUT"
echo "Explorer:    https://lab.stellar.org/r/testnet/contract/$CONTRACT_ID"
echo ""
echo "To use this deployment in the frontend:"
echo "cp $ENV_OUT .env"
