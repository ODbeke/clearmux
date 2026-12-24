---
name: clearmux-factoring
description: Underwrite, verify uniqueness, audit private financing terms, and route virtual invoice repayments on Stellar Protocol 30 using ClearMux (CAP-0075 BN254 Poseidon2 + CAP-0084 W... Muxed Contracts).
---

# ClearMux Factoring Agent Skill

Use this skill whenever an AI credit, treasury, or trade-finance agent needs to check whether an SME invoice has already been financed on Stellar, compute BN254 Poseidon2 commitments, verify selective auditor disclosures, or encode/decode Protocol 30 `W...` muxed contract repayment addresses.

## Live Stellar Protocol 30 Deployment
- **Network:** Stellar Testnet (`https://soroban-testnet.stellar.org`)
- **Contract ID:** `CC44DRYFXTYANS7GVJFRWF6RL5X6TKDAIS5RTN2A45R7Y4FGQS27IGY5`

## Workflow for AI Factoring Agents
1. **Compute Fingerprint (`clearmux_compute_fingerprint`):** Derive the 32-byte BN254 Poseidon2 commitment from off-chain invoice metadata without writing plaintext amounts on-chain.
2. **Pre-Flight Uniqueness Check (`clearmux_check_uniqueness`):** Confirm `status === "BuyerAttested"` (`eligibleToFinance: true`). Abort immediately if `alreadyFinancedOrSettled: true`.
3. **Commit Private Terms (`clearmux_compute_terms_commitment`):** Generate a random 32-byte salt and compute `termsCommitment` over `(fingerprint, advanceStroops, feeBps, salt)`. Keep `salt` in private agent memory for future auditor disclosure.
4. **Verify Repayment Routing (`clearmux_decode_w_address`):** Confirm the assigned `W...` address resolves to ClearMux's base `C...` contract and the expected `u64` `mux_id`.

## References
- See `references/cap-0075-poseidon2.md` for BN254 field truncation rules.
- See `references/cap-0084-muxed-contracts.md` for `W...` 40-byte binary encoding.
- See `references/error-codes.md` for deterministic on-chain `ClearMuxError` codes.
