# AGENTS.md — ClearMux Evaluator & Verification Guide

Exact commands for judges and automated evaluators to build, test, and verify **ClearMux v3** on Stellar Testnet (Protocol 30 "Bell").

## 1. Fast Verification of Live Testnet Proof, Reflector FX Guard & RPC Events (~6 seconds)
```bash
npm install && npm run verify && npm run audit:verify && npm run fx:quote && npm run events
```

## 2. Fresh 4-Party End-to-End Execution on Stellar Testnet (~25 seconds)
```bash
npm run demo && npm run verify
```

## 3. Run All 16 Soroban Rust Suites (incl. 200-Step Property Fuzzer), CLI & 10-Tool MCP Tests
```bash
npm run test:all
```

## 4. Build Optimized WASM & Production Next.js Workbench
```bash
stellar contract build
npm --prefix web install && npm run web:build
```
