# ClearMux

**Private Invoice Uniqueness Registry & Muxed Repayment Router on Stellar Protocol 30 ("Bell").**

> Finance every emerging-market SME invoice **strictly once** — without exposing invoice amounts, counterparty identities, or competing lenders' discount terms on-chain.

---

## Live Stellar Testnet Deployment (Protocol 30)

| Artifact | Value |
| --- | --- |
| **Network** | Stellar Testnet (Protocol 30 "Bell") |
| **Contract ID** | [`CDXVZFZSL3GHBZM7G5YIROSJWYQIHMBTMC6B6FUEJ47IOIWUZ2XVJRSO`](https://lab.stellar.org/r/testnet/contract/CDXVZFZSL3GHBZM7G5YIROSJWYQIHMBTMC6B6FUEJ47IOIWUZ2XVJRSO) |
| **WASM Hash** | `1039a00237378374979a3bcef3706759a49fb7d35f2e2cf19c1777aec123c17a` (13,970 bytes optimized) |
| **Deploy Tx** | [`fdbdaec195dabbd6e3d3794f91ab859b83a64e60f0f6375f12ddc344ccb000ed`](https://stellar.expert/explorer/testnet/tx/fdbdaec195dabbd6e3d3794f91ab859b83a64e60f0f6375f12ddc344ccb000ed) |
| **Tx 1 — Register (Poseidon2)** | [`c5ded2ae25541277ec8f746bb9342de2b0905bd2cc1de25d49794e016dcc4f9c`](https://stellar.expert/explorer/testnet/tx/c5ded2ae25541277ec8f746bb9342de2b0905bd2cc1de25d49794e016dcc4f9c) |
| **Tx 2 — Buyer Attest** | [`9c5c2184bcac4dcf9c7c47d355523169239c64a5ac0ddd77690e365f81464b31`](https://stellar.expert/explorer/testnet/tx/9c5c2184bcac4dcf9c7c47d355523169239c64a5ac0ddd77690e365f81464b31) |
| **Tx 3 — Lender A Finances (`mux_id=100001`)** | [`7482741db44e7246160d6fad708cc57fa6818313f7db0c8d8b8020cf027655c6`](https://stellar.expert/explorer/testnet/tx/7482741db44e7246160d6fad708cc57fa6818313f7db0c8d8b8020cf027655c6) |
| **Lender B Double-Finance Attempt** | **Blocked on-chain:** `Error(Contract, #4)` (`ClearMuxError::AlreadyFinanced`) |
| **Protocol 30 `W...` Repayment Address** | `WDXVZFZSL3GHBZM7G5YIROSJWYQIHMBTMC6B6FUEJ47IOIWUZ2XVIAAAAAAAAAMGUGNQS` |
| **Tx 4 — Buyer Settles via `W...` Address** | [`302e5377b5337b4402236f89c457f40dccde01f6f0516dd8efbfefe8386e02b8`](https://stellar.expert/explorer/testnet/tx/302e5377b5337b4402236f89c457f40dccde01f6f0516dd8efbfefe8386e02b8) |

---

## What It Does & Who It Is For

**Who it is for:** Emerging-market SME suppliers (e.g., Nigerian / African / LATAM trade suppliers) who need working capital against approved receivables, and factoring lenders / DeFi credit desks who refuse to fund invoices without protection against **double-financing fraud** (the failure behind the multi-billion-dollar First Brands and Tricolor collapses).

**How ClearMux solves it using Stellar's 2026 upgrades:**
1. **Protocol 25 ("X-Ray") Native BN254 Poseidon2 (`env.crypto_hazmat().poseidon2_permutation`):**
   - Each invoice is committed on-chain as a 32-byte BN254 Poseidon2 `fingerprint = Poseidon2(invoice_ref_hash, buyer_ref_hash, face_value, due_date)`.
   - The winning lender's private advance rate and discount fee are committed as a salted `terms_commitment = Poseidon2(fingerprint, advance_amount, fee_bps, salt)`.
   - **Result:** No invoice number, buyer name, face value, or lender discount rate is ever stored in contract state. Any competing lender checking or attempting to finance the same invoice receives an instant on-chain `AlreadyFinanced` rejection without seeing Lender A's book.
2. **Protocol 30 ("Bell") Muxed Contract Addresses (`W...` — CAP-0084):**
   - When Lender A finances an invoice, ClearMux assigns a unique 64-bit `repayment_mux_id` (starting at `100001`), producing a dedicated **Protocol 30 `W...` muxed contract address** encoding `(contract_id, repayment_mux_id)`.
   - At maturity, the buyer calls `settle_invoice` targeting that `W...` address. ClearMux extracts `muxed_destination.address()` and `muxed_destination.id()`, verifies it targets this contract (never using `MuxedAddress` as a storage key per CAP-0084), and routes the repayment atomically to the winning lender.
   - **Result:** One 14 KB Soroban contract handles millions of distinct invoice repayment addresses.

---

## How to Run

### Prerequisites
- **Node.js `22.12+`** (tested on Node `25.8.1`)
- *(Optional, only if rebuilding the Rust contract)* Rust with `wasm32v1-none` target and **Stellar CLI `30.0.1+`**

### One-Command Live Testnet Proof (CLI)
Runs a fresh 4-party lifecycle (Supplier, Buyer, Lender A, Lender B) directly against the live Stellar Testnet contract using ephemeral Friendbot-funded accounts, verifies the `AlreadyFinanced` block, and settles via a Protocol 30 `W...` address:

```bash
npm install && npm run demo && npm run verify
```

### One-Command Interactive Web App
Starts the Next.js workbench (pre-loaded with verified Testnet proofs, a live 4-party Testnet runner, and a live Stellar Testnet RPC + `W...` address decoder):

```bash
npm --prefix web install && npm run web
```
Then open `http://localhost:3000`.

### Run Soroban Contract Tests & Build WASM
```bash
cargo test
stellar contract build
```

---

## Environment Variables (Optional)
Copy `.env.example` to `.env` if you want to point at your own redeployed contract or custom token SAC. **No private keys or secrets are required** — the live demo script funds ephemeral Testnet accounts via Friendbot automatically.

- `STELLAR_RPC_URL` (default: `https://soroban-testnet.stellar.org`)
- `CLEARMUX_CONTRACT_ID` (default: `CDXVZFZSL3GHBZM7G5YIROSJWYQIHMBTMC6B6FUEJ47IOIWUZ2XVJRSO`)
- `CLEARMUX_TOKEN_ID` (default: `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`, Native XLM SAC on Testnet)

---

## Honest Disclosure (Scope & Limitations)
- **Token used in 1-click demo:** The live Testnet demo uses Stellar Testnet's Native XLM SAC (`CDLZFC3...HCYSC`) so judges can run `npm run demo` with zero manual trustline setup. The Soroban contract itself is asset-agnostic and accepts any Stellar Asset Contract (including USDC, EURC, or PYUSD) via the `token: Address` argument.
- **Privacy boundary:** Contract storage never stores plaintext invoice numbers, face values, or lender discount rates — only BN254 Poseidon2 digests. However, standard Stellar SAC `transfer` amounts (`advance_amount` and `repayment_amount`) are visible on-chain in token transfer events; hiding settlement amounts themselves would require pairing ClearMux with Stellar Confidential Tokens (developer preview) in a future iteration.
- **Off-chain negotiation:** Invoice PDF exchange and bilateral lender-supplier term negotiation happen off-chain; ClearMux enforces on-chain uniqueness, buyer attestation, atomic advance, and muxed repayment routing.
- **Poseidon2 parameters:** `poseidon.rs` calls Protocol 25's native `env.crypto_hazmat().poseidon2_permutation` over `BN254` (`t=3, d=5, R_F=8, R_P=56`, HorizenLabs diagonal `[1, 1, 2]`) with deterministic SHA-256 domain-separated round constants (`CLEARMUX_P2_BN254_V1:`).

---

## Repository Structure

```text
clearmux/
├── Cargo.toml                         # Rust workspace (soroban-sdk 30.0.0)
├── contracts/clearmux/
│   ├── Cargo.toml                     # features = ["hazmat-crypto"]
│   └── src/
│       ├── lib.rs                     # ClearMux Soroban contract (P25 + P30)
│       ├── poseidon.rs                # Protocol 25 BN254 Poseidon2 sponge wrapper
│       └── test.rs                    # 5 unit & security test suites
├── scripts/
│   ├── demo_testnet.mjs               # Live 4-party Stellar Testnet E2E runner
│   └── verify_testnet.mjs             # Independent RPC & W... address verifier
├── testnet-proof.json                 # Latest verified Testnet tx hashes & proofs
├── web/                               # Next.js 15 + Tailwind v4 interactive demo
│   └── src/
│       ├── app/page.tsx               # Live workbench + RPC inspector UI
│       ├── app/api/inspect/route.ts   # Live Soroban RPC + W... decoder endpoint
│       └── app/api/run-live-demo/     # On-demand live Testnet runner endpoint
├── README.md
└── AGENTS.md
```
