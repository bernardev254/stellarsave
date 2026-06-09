# Contributing to StellarSave

Thanks for helping improve StellarSave. This project is open source and welcomes small, focused contributions.

## Contribution Flow

Contributors should not push directly to `main`.

Use this flow instead:

1. Fork the repository.
2. Create a branch from `main`.
3. Make a focused change.
4. Run the relevant checks locally.
5. Open a pull request into `main`.
6. Respond to review feedback.

Suggested branch names:

```txt
fix/frontend-empty-state
feat/contract-events
docs/deploy-guide
```

## Local Setup

Install frontend dependencies:

```bash
cd frontend
npm install
```

Run the frontend:

```bash
npm run dev
```

Build the frontend:

```bash
npm run build
```

Check the contract:

```bash
cargo check --manifest-path contracts/savings/Cargo.toml
```

Build the Soroban WASM:

```bash
./scripts/build-contract.sh
```

## Pull Request Expectations

A good PR should:

- explain what changed and why;
- stay focused on one concern;
- include screenshots for UI changes;
- include tests or verification notes when behavior changes;
- avoid committing `.env`, private keys, `node_modules`, `dist`, or `target`;
- pass GitHub Actions checks before review.

## Code Style

Frontend:

- Keep UI clear, responsive, and accessible.
- Prefer existing React/Tailwind patterns in `frontend/src`.
- Keep wallet and contract logic out of presentation components when practical.

Contracts:

- Keep Soroban storage keys explicit.
- Validate user inputs before token movement.
- Use basis points for percentages.
- Keep contract functions small and easy to audit.

## Security

Never commit:

- seed phrases;
- private keys;
- funded test accounts you care about;
- `.env` files;
- secret RPC provider keys.

If you suspect a secret was committed, rotate it immediately and open an issue describing the remediation.

## Issue Labels

Good first contribution areas include:

- `good first issue`
- `frontend`
- `contract`
- `docs`
- `testing`

## License

By contributing, you agree that your work is provided under the project license terms in `licenses/`.
