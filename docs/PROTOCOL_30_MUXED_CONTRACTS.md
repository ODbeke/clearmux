# Protocol 30 ("Bell") Muxed Contract Addresses (`W...`)

Stellar Protocol 30 introduces **CAP-0084: Muxed Contract Addresses**, extending classic account multiplexing (`G...` -> `M...`) to smart contracts (`C...` -> `W...`).

## Why Trade Finance Needs `W...` Addresses
Factoring platforms manage thousands of concurrent receivables across dozens of liquidity providers. Deploying a separate escrow contract per invoice wastes ledger rent and complicates auditing. With CAP-0084:
1. ClearMux deploys **one** 17.8 KB contract (`C...`).
2. Each financed invoice receives a monotonic 64-bit `repayment_mux_id` (`100001`, `100002`, ...).
3. Off-chain ERPs, AI agents, and buyers address repayments to a dedicated `W...` strkey encoding `(contract_id, repayment_mux_id)`.

## 40-Byte StrKey Binary Layout
```text
+------------------------------------------+----------------------+
| Bytes 0..32: Base Contract Hash (C...)   | Bytes 32..40: u64 BE |
+------------------------------------------+----------------------+
                  32 bytes                         8 bytes
```

## CAP-0084 Storage Guardrail Compliance
Protocol 30 explicitly forbids using a `MuxedAddress` directly as a contract storage key to prevent unbounded ledger-key fragmentation. ClearMux enforces this pattern in `src/mux.rs` and `src/storage.rs`:
1. `muxed_destination.address() == env.current_contract_address()` verifies the `W...` address targets this contract (blocking cross-contract mux spoofing and `M...` classic accounts).
2. `let mux_id: u64 = muxed_destination.id().ok_or(InvalidMuxedAddress)?;` extracts the raw 64-bit ID.
3. Storage indexes `DataKey::MuxIndex(mux_id)` -> `fingerprint: BytesN<32>`.
