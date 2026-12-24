# Protocol 30 ("Bell") Muxed Contract Addresses (`W...`)

Stellar Protocol 30 introduces **CAP-0084: Muxed Contract Addresses**, extending classic account multiplexing (`G...` -> `M...`) to smart contracts (`C...` -> `W...`).

## Self-Routing Checkout Addresses
1. ClearMux deploys **one** 20.4 KB contract (`C...`).
2. Each `open_route` call allocates a 64-bit `mux_id` (`100001`, `100002`, ...).
3. Customers and agents settle directly to a `W...` strkey encoding `(contract_id, mux_id)` — no external memo parameter to omit or mistype.

## 40-Byte StrKey Binary Layout
```text
+------------------------------------------+----------------------+
| Bytes 0..32: Base Contract Hash (C...)   | Bytes 32..40: u64 BE |
+------------------------------------------+----------------------+
                  32 bytes                         8 bytes
```

## CAP-0084 Storage Guardrail Compliance
Protocol 30 prohibits using `MuxedAddress` directly as a contract storage key. ClearMux validates `muxed_destination.address() == env.current_contract_address()`, extracts `mux_id: u64 = muxed_destination.id()`, and indexes `DataKey::Route(mux_id)`.
