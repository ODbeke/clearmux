# Security & Threat Model

| Threat | Vector | ClearMux Mitigation | Verified By |
| --- | --- | --- | --- |
| **Duplicate Checkout Charge** | Customer clicks twice or an AI payment agent retries after timeout | First settlement marks route `Paid`; subsequent calls revert with `RouteAlreadyPaid (#3)` | `tests::double_pay_guard` (10-payer test) & live Testnet proof |
| **Payout Hijack / Fee Tampering** | Caller alters recipient address or `fee_bps` during `pay_muxed_route` | Contract recomputes BN254 Poseidon2 `split_commitment` on-chain; mismatch reverts with `SplitProofInvalid (#11)` | `tests::checkout_lifecycle` & live Testnet proof |
| **Take-Rate Scraping** | Competitors scrape contract storage to map platform fee percentages | `CheckoutRoute` stores only salted 32-byte Poseidon2 digests; zero plaintext recipient addresses or `fee_bps` | `tests::poseidon_splits` |
| **FX Slippage Below Quote** | Settlement asset drops between quote creation and payment | `pay_muxed_route` queries SEP-40 / Reflector feeds, checks freshness & spread, and enforces `median_price >= min_usd_price_14dec` (`BelowUsdFloor #15`) | `tests::oracle_floor_guard` & live Testnet proof |
| **Cross-Contract `W...` Spoofing** | Caller passes unmuxed `C...`, `M...` account, or another contract's `W...` | `extract_verified_mux_id` checks `muxed.address() == env.current_contract_address()` and `mux_id > 0` (`InvalidMuxedAddress #9`) | `tests::muxed_cap0084` |
| **Asset or Amount Substitution** | Caller settles wrong token SAC or partial amount | Enforces `route.token == token` (`TokenMismatch #8`) and `route.expected_amount == amount` (`AmountMismatch #7`) | `tests::auth_and_mismatch` |
| **Fund Custody Risk** | Funds trapped inside router contract | Non-custodial atomic split transfers directly `payer -> recipients`; `token.balance(contract_id) == 0` invariant | `tests::property_invariants` (200-step fuzzer) |
