# Benchmarks & Footprint

Measured on `soroban-sdk 30.1.0` / `stellar-cli 30.1.0` targeting `wasm32v1-none` (`opt-level = "z"`, LTO enabled).

## Binary Size
- **Unoptimized WASM:** `23,156 bytes`
- **Optimized WASM (`clearmux.wasm`):** **`20,484 bytes` (20.0 KB)**
- **Exported Entrypoints:** `10`

## Ledger Storage Profile
- **Per-Route Persistent Entry:** `DataKey::Route(u64)` -> `CheckoutRoute` (fixed-width fields, zero variable-length strings, 90-day TTL extension).
- **Instance Storage:** `NextMuxId` (`u64`) + `Stats` (`RouterStats`).
- **Contract Token Custody:** Always `0` stroops across all operations.
