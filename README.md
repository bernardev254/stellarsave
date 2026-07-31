# StellarSave

**Simple savings. Settled on Stellar.**

StellarSave is a goal-based crypto savings app built with Stellar and Soroban smart contracts. Users connect a Stellar wallet, join once, create named savings vaults, add funds over time, and withdraw according to transparent maturity and early-withdrawal penalty rules.

The product is Stellar-native: funds move through Soroban token contracts, and user actions are authorized with Stellar wallet signatures.

## What It Does

- Join the StellarSave savings app.
- Create named savings vaults such as `Emergency Fund`, `Laptop`, or `Rent`.
- Set a maturity date.
- Choose safe mode.
- Define an early-withdrawal penalty in basis points.
- Add more funds to an existing vault.
- Withdraw when mature.
- Route early-withdrawal penalties to the contract admin.

## Architecture

```txt
stellarsave/
  contracts/
    savings/          # Soroban Rust smart contract
  frontend/           # React + Vite + Tailwind app
  scripts/            # Build/deploy helpers
```

For a detailed architecture diagram and token transfer flow, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Smart Contract

The Soroban contract lives in `contracts/savings`.

Core methods:

- `initialize(admin, token)`
- `join(user, display_name)`
- `create_saving(user, name, amount, maturity_time, penalty_bps, safe_mode)`
- `increment_saving(user, name, amount)`
- `withdraw_saving(user, name)`
- `get_user(user)`
- `get_saving(user, name)`
- `get_saving_names(user)`

StellarSave does not rely on native call value. The contract transfers tokens from the user into the contract using the configured Soroban token contract.

## Frontend

The frontend is a React app in `frontend/`.

It supports:

- Freighter wallet connection
- Stellar network display
- demo mode when no contract ID is configured
- savings dashboard
- create saving modal
- add funds modal
- withdraw confirmation modal
- local vault tracking for demo and display refresh

## Environment

Copy `.env.example` to `.env` and fill in values after deployment:

```bash
cp .env.example .env
```

Important variables:

```bash
VITE_STELLARSAVE_CONTRACT_ID=
VITE_STELLARSAVE_TOKEN_ID=
VITE_STELLAR_RPC_URL=https://soroban-rpc.testnet.stellar.gateway.fm
VITE_STELLAR_NETWORK=testnet
VITE_TOKEN_SYMBOL=XLM
VITE_TOKEN_DECIMALS=7
```

## Run The Frontend

```bash
cd frontend
npm install
npm run dev
```

The app runs on port `5175` by default.

## Build The Contract

Install Stellar CLI first, then run:

```bash
./scripts/build-contract.sh
```

Or directly:

```bash
stellar contract build --manifest-path contracts/savings/Cargo.toml
```

## Deploy To Testnet

See [DEPLOY.md](DEPLOY.md) for the full deployment guide. The short path is:

```bash
./scripts/deploy-testnet.sh
cp .env.deployed .env
```

The script uses `alice` by default, derives the native XLM token contract ID, deploys StellarSave, initializes the contract, and writes frontend values to `.env.deployed`.


## Contributing

StellarSave welcomes community contributions. Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request. Contributors should work from branches and open PRs into `main`; direct pushes to `main` should be disabled in GitHub branch protection.

For deployment instructions, see [DEPLOY.md](DEPLOY.md). For beginner-friendly backlog ideas, see [Suggested Good First Issues](docs/NEXT_STEPS_ISSUES.md).

## Builderthon Pitch

Most crypto savings apps feel like technical dashboards. StellarSave takes the opposite approach: a simple, familiar savings experience backed by transparent Soroban contract rules.

Users only need to understand what matters: what they are saving for, how much they have saved, when the vault matures, and what penalty applies if they withdraw early.
