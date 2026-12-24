# AGENTS.md — ClearMux Evaluator & Verification Guide

Exact commands for judges and automated evaluators to build, test, and verify **ClearMux** on Stellar Testnet (Protocol 30 "Bell").

## 1. Fast Verification of Live Testnet Proof (~4 seconds)
Verifies off-chain CAP-0084 `W...` decoding, on-chain `verify_mux_target`, on-chain `Settled` state, and on-chain `verify_terms_commitment` (`valid=true`, `+1 bps tampered=false`) against `CC44DRYFXTYANS7GVJFRWF6RL5X6TKDAIS5RTN2A45R7Y4FGQS27IGY5`:

```bash
npm install && npm run verify && npm run audit:verify
```

## 2. Fresh 4-Party End-to-End Execution on Stellar Testnet (~25 seconds)
Funds 4 fresh Friendbot accounts, invokes Protocol 25 `poseidon2_permutation`, submits `register_invoice`, `attest_invoice`, `finance_invoice` (Lender A), confirms Lender B is blocked with `Error(Contract, #4)` (`AlreadyFinanced`), verifies auditor proof, and settles via Protocol 30 `W...` muxed contract address:

```bash
npm run demo && npm run verify
```

## 3. Run All 14 Soroban Rust Suites ( incl. 200-Step Property Fuzzer ), CLI & MCP Tests
```bash
cargo test
npm run cli:test
npm run mcp:test
node --test mcp/test/tools_validation.test.mjs
node scripts/validate_scenarios.mjs
```

## 4. Build Optimized WASM & Production Next.js Workbench
```bash
stellar contract build
npm --prefix web install && npm run web:build
```
