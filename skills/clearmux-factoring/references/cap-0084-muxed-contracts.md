# CAP-0084 Protocol 30 Muxed Contract Addresses (`W...`)

Stellar Protocol 30 ("Bell") extends multiplexed addressing from classic `M...` accounts to Soroban smart contracts using the `W...` strkey version byte.

## Binary Payload (40 Bytes)
- **Bytes `0..32`:** Raw 32-byte contract ID hash (identical to `StrKey.decodeContract(C...)`).
- **Bytes `32..40`:** Unsigned 64-bit big-endian multiplexing ID (`repayment_mux_id`).

## Storage Key Rule
Per CAP-0084, `MuxedAddress` cannot be used directly as a contract storage key. ClearMux validates `muxed.address() == env.current_contract_address()` and indexes `DataKey::MuxIndex(u64)` by the extracted `u64` ID.
