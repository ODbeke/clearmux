# Security Policy

## Scope
- `contracts/clearmux/` — Soroban Protocol 30 smart contract (`no_std`, non-custodial SAC settlement, CAP-0075 Poseidon2, CAP-0084 `MuxedAddress` routing).
- `mcp/` & `scripts/` — MCP stdio server and Soroban RPC verification utilities.

## Key Design Invariants
1. **Zero Token Custody:** ClearMux never holds user balances (`token_client.balance(contract_id) == 0` across all transitions, verified by our 200-step state-machine property fuzzer).
2. **Canonical BN254 Field Inputs:** All 32-byte inputs are masked to 253 bits (`< 2^253 < p`) prior to `poseidon2_permutation` to eliminate modulo-reduction aliasing.
3. **Strict CAP-0084 Storage Discipline:** `MuxedAddress` is never used as a storage key; `extract_verified_mux_id` enforces `muxed.address() == env.current_contract_address()` and `mux_id > 0`.

## Reporting
Open a private security advisory on GitHub rather than a public issue for any vulnerability affecting fund routing or commitment uniqueness.
