# Architecture

## Overview

StellarSave is a goal-based crypto savings application built on Stellar and Soroban smart contracts. Users interact through a browser-based React frontend that communicates with on-chain contracts via the Freighter wallet extension and Soroban RPC.

## System Diagram

```mermaid
sequenceDiagram
    participant User
    participant Freighter as Freighter<br/>(Browser Wallet)
    participant Frontend as React Frontend<br/>(Vite + Tailwind)
    participant RPC as Soroban RPC<br/>(Stellar Network)
    participant Contract as StellarSave<br/>Contract
    participant Token as Native XLM<br/>Token Contract

    Note over User,Token: Wallet Connection Flow
    User->>Frontend: Click "Connect Freighter"
    Frontend->>Freighter: requestAccess()
    Freighter->>Frontend: Public key + network passphrase
    Frontend->>Frontend: Store address in React state

    Note over User,Token: Create Saving Flow
    User->>Frontend: Fill vault form (name, amount, maturity, penalty)
    Frontend->>RPC: prepareTransaction(contract.call("create_saving", ...))
    RPC-->>Frontend: Simulated transaction XDR
    Frontend->>Freighter: signTransaction(XDR)
    Freighter->>User: Prompt to sign
    User-->>Freighter: Approve
    Freighter-->>Frontend: Signed XDR
    Frontend->>RPC: sendTransaction(signedTx)
    RPC->>Contract: Execute create_saving()
    Contract->>Token: transfer(user -> contract, amount)
    Token-->>Contract: Transfer confirmed
    Contract-->>RPC: Return SavingData
    RPC-->>Frontend: Transaction hash + result
    Frontend->>Frontend: Poll getTransaction() until confirmed
    Frontend-->>User: Vault created, dashboard updated
```

## Token Transfer Flow

All token movements in StellarSave go through Stellar's native XLM asset, which is exposed as a Soroban token contract. The StellarSave contract never holds XLM natively -- it acts as an escrow that calls `transfer()` on the configured token contract.

### Deposit (create_saving / increment_saving)

```
User's Stellar account  ──token.transfer()──>  StellarSave contract account
```

1. The user authorizes a transaction calling `create_saving` or `increment_saving`.
2. The StellarSave contract validates inputs (amount > 0, maturity in future, penalty <= 10000 BPS).
3. The contract calls `token::Client::transfer(user, contract, amount)` to move XLM from the user's account into the contract.
4. The vault data is stored in Soroban persistent storage keyed by `(user_address, vault_name)`.

### Withdrawal (withdraw_saving)

```
StellarSave contract account  ──token.transfer()──>  User's account  (payout)
StellarSave contract account  ──token.transfer()──>  Admin's account (penalty)
```

1. The user authorizes a transaction calling `withdraw_saving`.
2. The contract checks whether `now >= maturity_time`.
3. If mature: the full vault balance is transferred to the user.
4. If early: the penalty is calculated as `amount * penalty_bps / 10000`, sent to the admin, and the remainder is sent to the user.
5. The vault is marked as withdrawn.

### Key Properties

- **No native call value:** StellarSave does not rely on the transaction's `invocation` value. All tokens move via explicit `transfer()` calls on the token contract.
- **Escrow pattern:** The StellarSave contract acts as an escrow, holding user funds and distributing them on withdrawal according to maturity rules.
- **Penalty routing:** Early-withdrawal penalties are routed to the contract admin address set during `initialize()`.

## Component Responsibilities

| Component | Role |
|---|---|
| **Freighter** | Browser wallet extension. Signs transactions, provides the user's Stellar address and network passphrase. |
| **React Frontend** | Single-page app that renders the UI, manages wallet state, and orchestrates Soroban RPC calls via `frontend/src/lib/soroban.js`. |
| **Soroban RPC** | Stellar's RPC layer. Simulates transactions, submits signed transactions, and queries on-chain state. |
| **StellarSave Contract** | Soroban smart contract (`contracts/savings/src/lib.rs`). Manages users, vaults, maturity rules, and penalty distribution. |
| **Native XLM Token Contract** | Stellar's built-in asset exposed as a Soroban token contract. The StellarSave contract calls `transfer()` on this contract to move funds. |

## Data Flow Summary

```
Browser (Freighter + React)
    |
    | signTransaction / requestAccess
    v
Soroban RPC (Stellar Testnet/Mainnet)
    |
    | simulate / send / query
    v
StellarSave Contract
    |
    | token::transfer(from, to, amount)
    v
Native XLM Token Contract (on-chain)
```

## Security Notes

- The contract address and token contract address are configured via environment variables (`VITE_STELLARSAVE_CONTRACT_ID`, `VITE_STELLARSAVE_TOKEN_ID`). These are deployment-specific and must not be committed.
- Private keys never leave the Freighter wallet extension. The frontend only sends signed XDR to Soroban RPC.
- The contract enforces that `initialize()` can only be called once, preventing re-initialization attacks.
- The penalty rate is capped at 10000 BPS (100%) and maturity time must be in the future.
