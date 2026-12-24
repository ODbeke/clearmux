# Security & Threat Model

| Threat | Vector | ClearMux Mitigation | Verified By |
| --- | --- | --- | --- |
| **Double-Financing Fraud** | Supplier pledges the same invoice to Lender A and Lender B | Deterministic Poseidon2 `fingerprint` transitions to `Financed` atomically on first advance; subsequent calls revert with `AlreadyFinanced (#4)` | `tests::double_finance` (10-lender race) & live Testnet proof |
| **Phantom / Fake Invoice** | Supplier fabricates an unapproved receivable | `finance_invoice` requires `status == BuyerAttested`, gated by `buyer.require_auth()` | `tests::auth_matrix` & `tests::lifecycle` |
| **Competitor Book Espionage** | Competing lenders scrape public ledger for discount rates | Contract stores only salted BN254 Poseidon2 `terms_commitment`; zero plaintext invoice numbers or fee bps in `InvoiceRecord` | `tests::auditor_disclosure` |
| **Post-Financing Rug Cancel** | Supplier or buyer cancels invoice after receiving advance | `cancel_invoice` reverts with `AlreadyFinanced (#4)` once `status == Financed` | `tests::cancellation` |
| **Cross-Contract `W...` Spoofing** | Attacker passes a `W...` address belonging to another contract or an unmuxed `C...` | `extract_verified_mux_id` checks `muxed.address() == env.current_contract_address()` and `mux_id > 0` | `tests::muxed_cap0084` |
| **Settlement Token Substitution** | Buyer repays in a worthless token instead of financed USDC/XLM SAC | `settle_invoice` enforces `record.token == Some(token)` (`TokenMismatch #9`) | `tests::multi_token` |
| **Self-Dealing Wash Factoring** | Supplier acts as their own buyer or lender | `SamePartyNotAllowed (#6)` enforced across `supplier`, `buyer`, and `lender` | `tests::same_party_guards` |
| **Receivable Ledger Expiry** | 60–90 day trade invoice expires from Soroban state before maturity | `storage.rs` extends persistent TTL to `1,555,200` ledgers (~90 days) on every write and read | `tests::lifecycle` |
| **Fund Trapping Bug** | Tokens stuck inside registry contract | ClearMux is strictly non-custodial: advances transfer `lender -> supplier` and settlements transfer `buyer -> lender` atomically (`contract_balance == 0` invariant) | `tests::property_invariants` (200-step fuzzer) |
