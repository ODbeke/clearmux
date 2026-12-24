# DoraHacks BUIDL Submission Copy (Stellar Hacks: Full Orbit)

## Project Title
ClearMux

## One-Line Tagline
Private invoice uniqueness registry & CAP-0084 `W...` muxed repayment router on Stellar Protocol 30 — preventing double-financing without exposing lender books.

## Tech Tags
`Stellar`, `Soroban`, `Rust`, `Protocol 30`, `Poseidon2`, `ZK`, `DeFi`, `Payments`, `AI Agents`, `MCP`

## Full BUIDL Description (Copy-Paste Markdown)

### The Problem
Double-financed invoices — pledging the exact same trade receivable to two different lenders — triggered multi-billion-dollar credit collapses (First Brands, Tricolor) and keep emerging-market SME suppliers locked out of working capital. Public blockchains seem obvious for a shared uniqueness registry, except neither suppliers nor competing credit funds will publish invoice numbers, buyer identities, face values, or discount fees in plaintext on-chain.

### How ClearMux Solves It with Stellar's 2026 Upgrades
**ClearMux** is a single, non-custodial 17.8 KB Soroban smart contract built on **Protocol 30 ("Bell")** (`soroban-sdk 30.1.0`, `stellar-cli 30.1.0`, `@stellar/stellar-sdk 17.4.0`):

1. **Protocol 25 ("X-Ray" / CAP-0075) Native BN254 Poseidon2 Commitments:**
   - Calls `env.crypto_hazmat().poseidon2_permutation` over `BN254` to derive a deterministic 32-byte `invoice_fingerprint` and a salted `terms_commitment`.
   - Zero invoice numbers, buyer names, face values, or fee bps are stored in contract state.
   - First lender to finance wins atomically; any second lender attempting to finance the same fingerprint is rejected on-chain with `ClearMuxError::AlreadyFinanced (#4)` without learning Lender 1's terms.
   - Supports **selective auditor disclosure** via `verify_terms_commitment` (changing even 1 bps flips on-chain verification to `false`).
2. **Protocol 30 ("Bell" / CAP-0084) Muxed Contract Addresses (`W...`):**
   - Every financed invoice is assigned a unique 64-bit `repayment_mux_id`, generating a dedicated **`W...` muxed contract address** encoding `(contract_id, repayment_mux_id)`.
   - At maturity, the buyer settles to that `W...` address; ClearMux validates `muxed.address() == env.current_contract_address()`, extracts `muxed.id()`, and routes repayment atomically to the winning lender.
3. **AI Credit Agent Ready (8-Tool MCP Server + Agent Skill + `/llms.txt`):**
   - Ships with a zero-build stdio MCP server (`mcp/src/index.mjs`), an installable Stellar Agent Skill (`skills/clearmux-factoring/SKILL.md`), and `/llms.txt`.

### Verifiable Stellar Testnet Proof (Protocol 30)
- **Contract ID:** `CC44DRYFXTYANS7GVJFRWF6RL5X6TKDAIS5RTN2A45R7Y4FGQS27IGY5`
- **Deploy Tx:** `9c463a1fcbd9f922f3cf51f6729db9831071a126b56f80e6252eaf1826928443`
- **Tx 1 (`register_invoice`):** `b9b5bb2133fc9ce437f475dbc1279eafad06d4952f4bf45b7d7418ced5e6b4cb`
- **Tx 2 (`attest_invoice`):** `570304ab71dcb5a2dc8d60fdb6263ef497760909c165ccb27b883b5fbb82f056`
- **Tx 3 (`finance_invoice` by Lender A):** `f291b4161d2217c90b7918a34b9b789b1edd13244f6362925c2c2593a0e3ca2e`
- **Protocol 30 `W...` Repayment Address:** `WC44DRYFXTYANS7GVJFRWF6RL5X6TKDAIS5RTN2A45R7Y4FGQS27IAAAAAAAAAMGUHXKC`
- **Tx 4 (`settle_invoice` via `W...`):** `19c818488da2f9d834b104bdf364b390490df7075fe61c794c8c6d98cc31c141`

### How Judges Can Run & Verify in One Command
```bash
npm install && npm run demo && npm run verify
```
