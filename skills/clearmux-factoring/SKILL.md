---
name: clearmux-factoring
description: Underwrite, verify uniqueness, guard FX prices via Reflector SEP-40, stream Soroban contract events, and route virtual invoice repayments on Stellar Protocol 30 using ClearMux (CAP-0075 Poseidon2 + CAP-0084 W... Muxed Contracts).
---

# ClearMux Factoring Agent Skill

Use this skill whenever an AI credit, treasury, or trade-finance agent needs to check whether an SME invoice has already been financed on Stellar, compute BN254 Poseidon2 commitments, guard cross-currency FX exposure via Reflector SEP-40 oracles, or encode/decode Protocol 30 `W...` muxed contract repayment addresses.

## Live Stellar Protocol 30 Deployment
- **Network:** Stellar Testnet (`https://soroban-testnet.stellar.org`)
- **Contract ID (v3):** `CDTRVFTFCQ5GOD5JVFTEC3HY2MXJFEBRTUUPDE7AP4ED7UFOTR3YLM7B`

## Workflow for AI Factoring Agents
1. **Compute Fingerprint (`clearmux_compute_fingerprint`):** Derive the 32-byte BN254 Poseidon2 commitment from off-chain invoice metadata.
2. **Pre-Flight Uniqueness Check (`clearmux_check_uniqueness`):** Confirm `status === "BuyerAttested"` (`eligibleToFinance: true`).
3. **FX Staleness & Spread Check (`clearmux_quote_fx_guard`):** For non-USD receivables (`EUR`, `GBP`, `XLM`), query Reflector SEP-40 feeds through ClearMux's on-chain median/staleness guard.
4. **Commit Private Terms (`clearmux_compute_terms_commitment`):** Generate a 32-byte salt and compute `termsCommitment`.
5. **Monitor Settlement (`clearmux_query_events` / `clearmux_decode_w_address`):** Stream `InvoiceSettled` events from Soroban RPC `getEvents`.
