# StellarSave Deployment Guide

This guide explains how to build, deploy, initialize, and verify the StellarSave Soroban contract on Stellar testnet.

## Current Testnet Deployment

The latest deployed testnet contract from this workspace is:

```txt
Contract ID: CCD3DNXTUBGABAX6MC2PXAUYGGE4INGU2ZDFFYHJW4PEHMA6T5PKWJFL
Native XLM token contract: CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC
Admin account: GAEAJRLFDS32P44ARFDNQFTXZ3EOGQCRBEKGYXMRVUHRQRGTGX6BF5UD
RPC URL: https://soroban-rpc.testnet.stellar.gateway.fm
```

Explorer:

```txt
https://lab.stellar.org/r/testnet/contract/CCD3DNXTUBGABAX6MC2PXAUYGGE4INGU2ZDFFYHJW4PEHMA6T5PKWJFL
```

## Requirements

Install Rust and Stellar CLI:

```bash
cargo install --locked stellar-cli
```

Confirm the CLI is available:

```bash
stellar --version
```

Install the Soroban WASM target:

```bash
rustup target add wasm32v1-none
```

## Configure Alice

The deployment script uses `alice` by default.

Create and fund Alice on testnet:

```bash
stellar keys generate alice --network testnet --fund
```

If Alice already exists, fund it again:

```bash
stellar keys fund alice --network testnet
```

Show Alice's public address:

```bash
stellar keys address alice
```

## Build Contract

From the project root:

```bash
./scripts/build-contract.sh
```

Expected WASM output:

```txt
target/wasm32v1-none/release/stellarsave_savings.wasm
```

## Deploy To Testnet

The default script uses Gateway.fm's public testnet RPC because it worked reliably from this machine:

```bash
./scripts/deploy-testnet.sh
```

The script will:

- use `alice` as the source account;
- build the Soroban WASM;
- derive the native XLM token contract ID;
- deploy the StellarSave contract;
- initialize the contract with Alice as admin;
- write frontend values to `.env.deployed`.

To use a different identity or RPC endpoint:

```bash
STELLAR_ACCOUNT=alice \
STELLAR_RPC_URL=https://soroban-rpc.testnet.stellar.gateway.fm \
./scripts/deploy-testnet.sh
```

After deployment, copy the generated env file:

```bash
cp .env.deployed .env
```

## Frontend Environment

The frontend expects these variables:

```bash
VITE_APP_NAME=StellarSave
VITE_STELLAR_NETWORK=testnet
VITE_STELLAR_NETWORK_PASSPHRASE=Test SDF Network ; September 2015
VITE_STELLAR_RPC_URL=https://soroban-rpc.testnet.stellar.gateway.fm
VITE_STELLAR_HORIZON_URL=https://horizon-testnet.stellar.org
VITE_STELLARSAVE_CONTRACT_ID=<deployed-contract-id>
VITE_STELLARSAVE_TOKEN_ID=<native-token-contract-id>
VITE_TOKEN_SYMBOL=XLM
VITE_TOKEN_DECIMALS=7
```

## Verify Deployment

Read the initialized admin:

```bash
stellar contract invoke \
  --id CCD3DNXTUBGABAX6MC2PXAUYGGE4INGU2ZDFFYHJW4PEHMA6T5PKWJFL \
  --source-account alice \
  --rpc-url https://soroban-rpc.testnet.stellar.gateway.fm \
  --network-passphrase "Test SDF Network ; September 2015" \
  -- \
  get_admin
```

Read the configured token:

```bash
stellar contract invoke \
  --id CCD3DNXTUBGABAX6MC2PXAUYGGE4INGU2ZDFFYHJW4PEHMA6T5PKWJFL \
  --source-account alice \
  --rpc-url https://soroban-rpc.testnet.stellar.gateway.fm \
  --network-passphrase "Test SDF Network ; September 2015" \
  -- \
  get_token
```

Expected values:

```txt
get_admin -> GAEAJRLFDS32P44ARFDNQFTXZ3EOGQCRBEKGYXMRVUHRQRGTGX6BF5UD
get_token -> CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC
```

## Run Frontend

```bash
cd frontend
npm install
npm run dev
```

The frontend runs on:

```txt
http://localhost:5175
```

## Troubleshooting

### `client error (Connect)`

If the default SDF endpoint fails from your machine, use Gateway.fm's testnet RPC:

```bash
export STELLAR_RPC_URL=https://soroban-rpc.testnet.stellar.gateway.fm
```

This workspace hit TLS verification trouble with:

```txt
https://soroban-testnet.stellar.org
```

Gateway.fm returned healthy RPC responses and was used for the successful deployment.

### `Unable to fund account alice`

Friendbot may fail because of local TLS or network issues. You can fund manually:

```bash
ALICE=$(stellar keys address alice)
curl -k "https://friendbot.stellar.org/?addr=$ALICE"
```

Then confirm the account exists:

```bash
curl -k "https://horizon-testnet.stellar.org/accounts/$ALICE"
```

### `wasm32v1-none target may not be installed`

Install the target:

```bash
rustup target add wasm32v1-none
```

### `overflow-checks is not enabled`

Soroban CLI requires release overflow checks. The root `Cargo.toml` should include:

```toml
[profile.release]
overflow-checks = true
```
