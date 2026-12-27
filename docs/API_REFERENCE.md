# ClearMux API Reference

## 1. Soroban Contract (`CBW4RDZVMWM4GXWFXNT7UVZNRS2LZMZCQSC7WOOBFZL76CYGWNHG3JYD`)

- `compute_split_commitment(primary_recipient: Address, fee_recipient: Address, fee_bps: u32, salt: BytesN<32>) -> Result<BytesN<32>, ClearMuxError>`
- `verify_split_commitment(mux_id: u64, primary_recipient: Address, fee_recipient: Address, fee_bps: u32, salt: BytesN<32>) -> Result<bool, ClearMuxError>`
- `open_route(merchant: Address, token: Address, expected_amount: i128, split_commitment: BytesN<32>, min_usd_price_14dec: i128, expires_at: u64) -> Result<CheckoutRoute, ClearMuxError>`
- `pay_muxed_route(payer: Address, muxed_destination: MuxedAddress, token: Address, amount: i128, primary_recipient: Address, fee_recipient: Address, fee_bps: u32, salt: BytesN<32>, oracles: Vec<Address>, fx_asset: Sep40Asset, max_staleness_secs: u64, max_deviation_bps: u32) -> Result<CheckoutRoute, ClearMuxError>`
- `cancel_route(merchant: Address, mux_id: u64) -> Result<CheckoutRoute, ClearMuxError>`
- `quote_fx_price_guard(oracles: Vec<Address>, asset: Sep40Asset, max_staleness_secs: u64, max_deviation_bps: u32) -> Result<GuardedFxQuote, ClearMuxError>`
- `verify_mux_target(muxed_destination: MuxedAddress) -> Result<DecodedMuxTarget, ClearMuxError>`
- `check_route_status(mux_id: u64) -> RouteStatus`
- `get_route(mux_id: u64) -> Option<CheckoutRoute>`
- `get_stats() -> RouterStats`

## 2. Web App HTTP Endpoints (`web/src/app/api` · `https://clearmux.vercel.app/api`)
- `GET /api/health` — Latest Protocol 30 ledger sequence and live Reflector `XLM/USD` median quote.
- `GET /api/inspect?query=<W... | mux_id>` — Decodes `W...` strkey and reads live `CheckoutRoute` + `RouterStats`.
- `POST /api/run-live-demo` — Runs a live 4-check clearing cycle on Stellar Testnet.
- `POST /api/audit-verify` — Calls `verify_split_commitment` on Testnet for interactive `+1 bps` tamper checks.
- `POST /api/compute-commitment` — Simulates `compute_split_commitment` for browser-wallet route creation.
- `GET /api/fx-guard?symbol=XLM` — Queries Reflector SEP-40 Fiat & Crypto feeds via `quote_fx_price_guard`.
- `GET /api/events` — Streams contract events from Soroban RPC `getEvents`.
