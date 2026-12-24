---
name: clearmux-router
description: Mint Protocol 30 W... virtual checkout addresses, commit private BN254 Poseidon2 revenue splits, enforce Reflector SEP-40 USD price floors, and inspect settlement receipts on Stellar.
---

# ClearMux Payment Router Skill

Use this skill when an agent or merchant application on Stellar needs per-order virtual `W...` checkout addresses (`CAP-0084`) backed by private `BN254 Poseidon2` revenue-split commitments (`CAP-0075`) and live Reflector `SEP-40` USD floor checks.

## Live Deployment (Protocol 30 Testnet)
- **Contract ID:** `CBW4RDZVMWM4GXWFXNT7UVZNRS2LZMZCQSC7WOOBFZL76CYGWNHG3JYD`
- **RPC:** `https://soroban-testnet.stellar.org`

## Agent Flow
1. `clearmux_quote_fx_guard` — Read live Reflector SEP-40 asset price (`XLM` or `EUR`).
2. `clearmux_compute_split_commitment` — Commit `(primaryRecipient, feeRecipient, feeBps, salt)` via Protocol 25 Poseidon2.
3. `clearmux_encode_w_address` / `clearmux_inspect_route` — Inspect `W...` checkout state (`Open`, `Paid`, `Cancelled`) before paying.
4. `clearmux_verify_split_receipt` — Prove exact revenue split to a counterparty using the receipt salt.
