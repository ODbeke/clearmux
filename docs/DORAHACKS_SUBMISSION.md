# DoraHacks BUIDL Submission Copy (Stellar Hacks: Full Orbit)

## Project Title
ClearMux

## One-Line Tagline
Private invoice uniqueness registry, Reflector SEP-40 FX guard & CAP-0084 `W...` muxed repayment router on Stellar Protocol 30 — preventing double-financing without exposing lender books.

## Tech Tags
`Stellar`, `Soroban`, `Rust`, `Protocol 30`, `Poseidon2`, `ZK`, `DeFi`, `Payments`, `AI Agents`, `MCP`

## Full BUIDL Description (Copy-Paste Markdown)

### The Problem
Double-financed invoices — pledging the exact same trade receivable to multiple lenders — triggered multi-billion-dollar credit collapses (First Brands, Tricolor) and starve emerging-market SME suppliers of affordable working capital. Public blockchains seem natural for a shared uniqueness registry, except neither suppliers nor competing credit desks will publish invoice numbers, buyer identities, face values, or discount fees in plaintext on-chain.

### How ClearMux Solves It with Stellar's 2026 Mixtape
**ClearMux** is a single, non-custodial 23 KB Soroban smart contract built on **Protocol 30 ("Bell")** (`soroban-sdk 30.1.0`, `stellar-cli 30.1.0`, `@stellar/stellar-sdk 17.4.0`):

1. **Protocol 25 ("X-Ray" / CAP-0075) Native BN254 Poseidon2 Commitments:**
   - Calls `env.crypto_hazmat().poseidon2_permutation` over `BN254` to derive a deterministic 32-byte `invoice_fingerprint` and a salted `terms_commitment`.
   - First lender to finance wins atomically; any second lender is rejected on-chain with `ClearMuxError::AlreadyFinanced (#4)` without learning Lender 1's terms.
   - Supports **selective auditor disclosure** via `verify_terms_commitment` (tampering by even `1 bps` flips verification to `false`).
2. **Protocol 30 ("Bell" / CAP-0084) Muxed Contract Addresses (`W...`):**
   - Every financed invoice gets a unique 64-bit `repayment_mux_id`, generating a dedicated **`W...` muxed contract address** encoding `(contract_id, repayment_mux_id)` so one contract routes millions of virtual invoice repayments directly to the winning lender.
3. **Reflector SEP-40 Multi-Oracle FX Price & Staleness Guard:**
   - `quote_fx_price_guard` and `finance_invoice_fx_guarded` read live SEP-40 feeds (Reflector Fiat `EUR/GBP` & Crypto `XLM/BTC` on Testnet), reject stale or divergent feeds, and return the median price.
4. **Protocol 26 90-Day TTL + Soroban RPC `getEvents` + Stellar Wallets Kit + 10-Tool MCP Server:**
   - Extends persistent TTL to 90 days, streams live contract events via `getEvents`, supports multi-wallet browser signing via `@creit.tech/stellar-wallets-kit` (Varial, MetaMask Stellar, xBull, Albedo, LOBSTR), and ships a 10-tool stdio MCP server + Stellar Agent Skill + `/llms.txt`.

### Verifiable Stellar Testnet Proof (Protocol 30)
- **Contract ID (v3):** `CDTRVFTFCQ5GOD5JVFTEC3HY2MXJFEBRTUUPDE7AP4ED7UFOTR3YLM7B`
- **Deploy Tx:** `154b6d24cf665eb092ef66c87f0424be862c07bc18f6cff55a7ec515fe722d2f`
- **Tx 1 (`register_invoice`):** `091750acd1838c4a7e0e10c161bcd2b964411ff9fe87c2fa9c62b41ab1a80945`
- **Tx 2 (`attest_invoice`):** `2c36e756a8ca05f332eaebb549f92f53874f3b92b928243a7454ee96afec2b3b`
- **Tx 3 (`finance_invoice` by Lender A):** `326b5d0a7426d81b4a31e224a1495dcc3ea06b626fd33f8a1a4ef1f9b1e34c7d`
- **Protocol 30 `W...` Repayment Address:** `WDTRVFTFCQ5GOD5JVFTEC3HY2MXJFEBRTUUPDE7AP4ED7UFOTR3YKAAAAAAAAAMGUF3KW`
- **Tx 4 (`settle_invoice` via `W...`):** `cc01298a53ca405c286fff086ce11cdfc0e58b054e5a576815647364e28e6a83`

### One-Command Verification for Judges
```bash
npm install && npm run demo && npm run verify && npm run fx:quote && npm run events
```
