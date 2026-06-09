# Suggested Good First Issues

These are copy-ready issue ideas for the StellarSave GitHub repository.

## 1. Add Contract Event Emission

Labels: `good first issue`, `contract`

Add Soroban events for `join`, `create_saving`, `increment_saving`, and `withdraw_saving` so indexers and frontends can follow user activity.

Acceptance criteria:

- Each state-changing contract method emits a useful event.
- Event topics include the user address and action name where appropriate.
- Contract checks still pass.

## 2. Add Contract Unit Tests For Join Flow

Labels: `good first issue`, `contract`, `testing`

Create Soroban unit tests covering `initialize`, `join`, duplicate joins, and `get_user`.

Acceptance criteria:

- Tests live under `contracts/savings/tests` or a contract test module.
- Duplicate join attempts fail with the expected error.
- `cargo test --manifest-path contracts/savings/Cargo.toml` passes.

## 3. Add Contract Unit Tests For Saving Creation

Labels: `good first issue`, `contract`, `testing`

Test `create_saving` validation for zero amount, past maturity, invalid penalty, and duplicate saving names.

Acceptance criteria:

- Invalid inputs fail.
- A valid saving can be retrieved with `get_saving`.
- Token balances update as expected in tests.

## 4. Improve Frontend Wallet Error Messages

Labels: `good first issue`, `frontend`

Make wallet connection errors more specific for missing Freighter, rejected requests, and wrong network.

Acceptance criteria:

- Missing Freighter shows an install-friendly message.
- Rejected wallet requests show a human-readable message.
- No raw stack traces appear in toasts.

## 5. Add A Network Status Panel

Labels: `good first issue`, `frontend`

Add a compact network status panel showing the connected Stellar network, RPC URL, contract ID, and token symbol.

Acceptance criteria:

- Panel is visible from the dashboard.
- Long IDs are shortened.
- Layout works on mobile.

## 6. Add Empty-State Demo Vaults Button

Labels: `good first issue`, `frontend`

Add a non-chain demo helper that populates local sample savings vaults when no wallet is connected or when demo mode is active.

Acceptance criteria:

- Button only appears in demo mode or empty state.
- Sample vaults are stored locally.
- User can clear or replace sample vaults by creating real ones.

## 7. Improve Date And Amount Formatting

Labels: `good first issue`, `frontend`

Tighten formatting for XLM amounts and maturity dates across cards, details, and confirmation modals.

Acceptance criteria:

- Amounts use consistent decimal precision.
- Dates are readable on mobile.
- Very long labels do not overflow cards.

## 8. Add Deployment Smoke-Test Script

Labels: `good first issue`, `scripts`, `testing`

Create a script that reads `get_admin` and `get_token` for a deployed contract and exits non-zero if values are missing.

Acceptance criteria:

- Script accepts `CONTRACT_ID`, `STELLAR_ACCOUNT`, and `STELLAR_RPC_URL` env vars.
- Script prints readable success/failure output.
- Script is documented in `DEPLOY.md`.

## 9. Add GitHub Issue Templates

Labels: `good first issue`, `docs`

Add GitHub issue templates for bug reports, feature requests, and good-first task proposals.

Acceptance criteria:

- Templates live under `.github/ISSUE_TEMPLATE`.
- Templates ask for environment details when relevant.
- README or CONTRIBUTING links to the issue flow.

## 10. Add A Short Architecture Diagram

Labels: `good first issue`, `docs`

Add a simple architecture diagram showing Freighter, React frontend, Soroban RPC, StellarSave contract, and native XLM token contract.

Acceptance criteria:

- Diagram is in README or `docs/ARCHITECTURE.md`.
- Text explains the token transfer flow.
- No private deployment secrets are included.
