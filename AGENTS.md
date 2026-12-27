# AGENTS.md — ClearMux Judge & Evaluator Guide

Exact commands to verify, test, and run **ClearMux** on Stellar Testnet (Protocol 30 "Bell"). No `.env` file or secret keys are required.

## 1. Re-verify existing live Testnet receipt (~4 seconds)
Checks CAP-0084 `W...` decoding, on-chain `verify_mux_target`, on-chain `Paid` status, live Reflector SEP-40 `XLM/USD` & `EUR/USD` feeds, Soroban RPC `getEvents`, and on-chain Poseidon2 `+1 bps` tamper rejection against `CBW4RDZVMWM4GXWFXNT7UVZNRS2LZMZCQSC7WOOBFZL76CYGWNHG3JYD`:

```bash
npm install && npm run verify && npm run audit:verify && npm run fx:quote && npm run events
```

## 2. Run a fresh end-to-end clearing cycle on Stellar Testnet (~25 seconds)
Funds 4 ephemeral Testnet accounts via Horizon Friendbot, reads live Reflector `XLM/USD`, mints a new `W...` checkout route (`open_route`), confirms `+1 bps` split tampering refuses (`SplitProofInvalid #11`), settles the 85/15 split (`pay_muxed_route`), and confirms duplicate payment to the same `W...` address refuses (`RouteAlreadyPaid #3`):

```bash
npm run demo && npm run verify
```

## 3. Run all Rust unit, 200-step property fuzzer, CLI, MCP & preset tests
```bash
npm run test:all
```

## 4. Run or build the web app (live at https://clearmux.vercel.app)
```bash
npm --prefix web install && npm run web
```
*(Typecheck & production build check: `npm --prefix web run typecheck && npm run web:build`.)*
