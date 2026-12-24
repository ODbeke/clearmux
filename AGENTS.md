# AGENTS.md — ClearMux Evaluator & Verification Guide

This file provides exact commands for judges and automated evaluators to verify **ClearMux** on Stellar Testnet (Protocol 30 "Bell").

## 1. Verify Existing Live Testnet Deployment (Fastest — ~3 seconds)
Checks that the Protocol 30 `W...` muxed contract address decodes cleanly to `(contractId, mux_id)` and queries `soroban-testnet.stellar.org` via Soroban RPC to confirm on-chain state matches `testnet-proof.json`:

```bash
npm install && npm run verify
```

## 2. Run a Fresh 4-Party End-to-End Proof on Stellar Testnet (~25 seconds)
Funds 4 fresh Friendbot accounts, calls Protocol 25 `poseidon2_permutation` on-chain, submits `register_invoice`, `attest_invoice`, `finance_invoice` (Lender A), proves Lender B is rejected with `Error(Contract, #4)` (`AlreadyFinanced`), and executes `settle_invoice` targeting the invoice's Protocol 30 `W...` muxed contract address:

```bash
npm run demo && npm run verify
```

## 3. Run Contract Unit Tests & Compile Optimized WASM
Requires Rust (`wasm32v1-none`) and Stellar CLI `30.0.1+`:

```bash
cargo test
stellar contract build
```

## 4. Run the Interactive Web App
```bash
npm --prefix web install && npm run web
```
Open `http://localhost:3000`.
