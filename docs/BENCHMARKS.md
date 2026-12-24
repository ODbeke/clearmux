# Benchmarks & Footprint Metrics

Measured on `soroban-sdk 30.1.0` / `stellar-cli 30.1.0` targeting `wasm32v1-none` (`opt-level = "z"`, LTO enabled).

## Binary Footprint
- **Unoptimized WASM:** `20,140 bytes`
- **Optimized WASM (`clearmux.wasm`):** **`17,856 bytes` (17.4 KB)**
- **Exported Entrypoints:** `13`

## Ledger Storage Profile
- **Per-Invoice Persistent Entries:**
  - `DataKey::Invoice(BytesN<32>)` -> `InvoiceRecord` (~180 bytes XDR, zero variable-length strings)
  - `DataKey::MuxIndex(u64)` -> `BytesN<32>` (allocated only when financed; ~48 bytes XDR)
- **Instance Storage Entries:**
  - `DataKey::NextMuxId` (`u64`)
  - `DataKey::Stats` (`5 x u64` counters)
- **Contract Token Custody Balance:** Always `0` stroops (atomic direct SAC transfers).

## Test Suite Execution Speed
- **14 Soroban Rust Unit & 200-Step Property Fuzzer Suites:** `~0.6s`
- **CLI & MCP Stdio Integration Tests:** `~0.7s`
- **Full 4-Tx Stellar Testnet Live Proof (`npm run demo`):** `~25s` (4 ledger closes + Friendbot funding)
