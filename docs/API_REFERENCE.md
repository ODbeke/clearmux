# ClearMux API Reference

## 1. Soroban Smart Contract (`CC44DRYFXTYANS7GVJFRWF6RL5X6TKDAIS5RTN2A45R7Y4FGQS27IGY5`)

### Cryptographic & Audit Functions (Protocol 25)
- `compute_invoice_fingerprint(invoice_ref_hash: BytesN<32>, buyer_ref_hash: BytesN<32>, face_value_stroops: i128, due_date: u64) -> Result<BytesN<32>, ClearMuxError>`
- `compute_terms_commitment(fingerprint: BytesN<32>, advance_amount: i128, fee_bps: u32, salt: BytesN<32>) -> Result<BytesN<32>, ClearMuxError>`
- `verify_terms_commitment(fingerprint: BytesN<32>, advance_amount: i128, fee_bps: u32, salt: BytesN<32>) -> Result<bool, ClearMuxError>`

### Lifecycle Write Functions
- `register_invoice(supplier: Address, buyer: Address, fingerprint: BytesN<32>, due_date: u64) -> Result<InvoiceRecord, ClearMuxError>`
- `attest_invoice(buyer: Address, fingerprint: BytesN<32>) -> Result<InvoiceRecord, ClearMuxError>`
- `cancel_invoice(caller: Address, fingerprint: BytesN<32>) -> Result<InvoiceRecord, ClearMuxError>`
- `finance_invoice(lender: Address, fingerprint: BytesN<32>, token: Address, advance_amount: i128, terms_commitment: BytesN<32>) -> Result<InvoiceRecord, ClearMuxError>`
- `settle_invoice(buyer: Address, muxed_destination: MuxedAddress, token: Address, repayment_amount: i128) -> Result<InvoiceRecord, ClearMuxError>`

### Inspection Functions (Protocol 30)
- `verify_mux_target(muxed_destination: MuxedAddress) -> Result<DecodedMuxTarget, ClearMuxError>`
- `check_status(fingerprint: BytesN<32>) -> InvoiceStatus`
- `get_invoice(fingerprint: BytesN<32>) -> Option<InvoiceRecord>`
- `get_invoice_by_mux_id(mux_id: u64) -> Option<InvoiceRecord>`
- `get_stats() -> RegistryStats`

---

## 2. Next.js Workbench REST Endpoints (`web/src/app/api`)
- `GET /api/health` — Returns Soroban Testnet RPC health and latest Protocol 30 ledger sequence.
- `GET /api/inspect?query=<W... | mux_id | 0x...>` — Decodes `W...` strkey and queries live on-chain `InvoiceRecord` + `RegistryStats`.
- `POST /api/run-live-demo` — Funds 4 ephemeral Friendbot wallets and executes the full 4-tx + double-finance-block Testnet proof.
- `POST /api/audit-verify` — Calls `verify_terms_commitment` on Testnet to test selective auditor disclosure.
- `POST /api/compute-commitment` — Simulates `compute_invoice_fingerprint` on Testnet.
