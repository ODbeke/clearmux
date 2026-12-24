# ClearMux

[![ClearMux CI](https://github.com/ODbeke/clearmux/actions/workflows/ci.yml/badge.svg)](https://github.com/ODbeke/clearmux/actions/workflows/ci.yml)

**Private Invoice Uniqueness Registry & Muxed Repayment Router on Stellar Protocol 30 ("Bell").**

> Finance every emerging-market SME invoice **strictly once** — without exposing invoice numbers, buyer identities, face values, or competing lenders' discount terms on-chain.

---

## Live Stellar Testnet Deployment (Protocol 30 "Bell")

| Artifact | Value |
| --- | --- |
| **Network** | Stellar Testnet (Protocol 30 "Bell") |
| **Contract ID (v2 — 13 functions)** | [`CC44DRYFXTYANS7GVJFRWF6RL5X6TKDAIS5RTN2A45R7Y4FGQS27IGY5`](https://lab.stellar.org/r/testnet/contract/CC44DRYFXTYANS7GVJFRWF6RL5X6TKDAIS5RTN2A45R7Y4FGQS27IGY5) |
| **WASM Hash** | `a375f136f7df5859bf1f34005846aaf20ea19f0b59d86b22a42cba73500c8c52` (`17,856 bytes` optimized) |
| **Deploy Tx** | [`9c463a1fcbd9f922f3cf51f6729db9831071a126b56f80e6252eaf1826928443`](https://stellar.expert/explorer/testnet/tx/9c463a1fcbd9f922f3cf51f6729db9831071a126b56f80e6252eaf1826928443) |
| **Tx 1 — Register (Poseidon2)** | [`b9b5bb2133fc9ce437f475dbc1279eafad06d4952f4bf45b7d7418ced5e6b4cb`](https://stellar.expert/explorer/testnet/tx/b9b5bb2133fc9ce437f475dbc1279eafad06d4952f4bf45b7d7418ced5e6b4cb) |
| **Tx 2 — Buyer Attest** | [`570304ab71dcb5a2dc8d60fdb6263ef497760909c165ccb27b883b5fbb82f056`](https://stellar.expert/explorer/testnet/tx/570304ab71dcb5a2dc8d60fdb6263ef497760909c165ccb27b883b5fbb82f056) |
| **Tx 3 — Lender A Finances (`mux_id=100001`)** | [`f291b4161d2217c90b7918a34b9b789b1edd13244f6362925c2c2593a0e3ca2e`](https://stellar.expert/explorer/testnet/tx/f291b4161d2217c90b7918a34b9b789b1edd13244f6362925c2c2593a0e3ca2e) |
| **Lender B Double-Finance Attempt** | **Blocked on-chain:** `Error(Contract, #4)` (`ClearMuxError::AlreadyFinanced`) |
| **Selective Auditor Terms Proof** | **Verified on-chain (`true`); `+1 bps` tampered fee rejected (`false`)** |
| **Protocol 30 `W...` Repayment Address** | `WC44DRYFXTYANS7GVJFRWF6RL5X6TKDAIS5RTN2A45R7Y4FGQS27IAAAAAAAAAMGUHXKC` |
| **Tx 4 — Buyer Settles via `W...` Address** | [`19c818488da2f9d834b104bdf364b390490df7075fe61c794c8c6d98cc31c141`](https://stellar.expert/explorer/testnet/tx/19c818488da2f9d834b104bdf364b390490df7075fe61c794c8c6d98cc31c141) |

*(Initial v1 deployment remains verifiable at `CDXVZFZSL3GHBZM7G5YIROSJWYQIHMBTMC6B6FUEJ47IOIWUZ2XVJRSO`.)*

---

## What It Does & Who It Is For

**Who it is for:** Emerging-market SME suppliers (e.g., Nigerian, Kenyan, Ghanaian, and Brazilian trade exporters) who need working capital against buyer-approved receivables, and credit funds / DeFi factoring desks who require cryptographic protection against **double-financing fraud** (the failure behind the multi-billion-dollar First Brands and Tricolor collapses).

**How ClearMux combines Stellar's 2026 upgrades:**
1. **Protocol 25 ("X-Ray" / CAP-0075) Native BN254 Poseidon2 (`poseidon2_permutation`):**
   - Commits each invoice to a deterministic 32-byte BN254 Poseidon2 `fingerprint` and commits the winning lender's private discount rate to a salted `terms_commitment`.
   - Competing lenders get an instant `AlreadyFinanced` proof without seeing invoice sizes or Lender A's deal book, while authorized auditors can verify disclosed terms via `verify_terms_commitment`.
2. **Protocol 30 ("Bell" / CAP-0084) Muxed Contract Addresses (`W...`):**
   - Every financed invoice gets a unique 64-bit `repayment_mux_id`, producing a dedicated **`W...` muxed contract address** encoding `(contract_id, repayment_mux_id)`.
   - When the buyer calls `settle_invoice` targeting that `W...` address, ClearMux validates `muxed.address() == env.current_contract_address()`, extracts `muxed.id()`, and routes repayment atomically to the winning lender.
3. **90-Day Ledger TTL + Non-Custodial SAC Routing:**
   - Automatically extends persistent state TTL to `1,555,200` ledgers (~90 days) for real trade-finance maturities and holds `0` token balance across all transitions.
4. **AI Agent Tooling (8-Tool MCP Server + Stellar Skill + `/llms.txt`):**
   - Includes a zero-build stdio MCP server (`mcp/src/index.mjs`), an Agent Skill (`skills/clearmux-factoring/SKILL.md`), and `/llms.txt`.

---

## How to Run

### Prerequisites
- **Node.js `22.12+`** (tested on Node `22.14` and `25.8`)
- *(Optional, only if rebuilding the Rust contract)* Rust (`wasm32v1-none`) and **Stellar CLI `30.0.1+`**

### One-Command Live Testnet Proof (CLI)
Funds 4 fresh Friendbot accounts, runs all 4 Soroban Testnet transactions + double-financing block + selective auditor disclosure proof + `W...` muxed settlement:

```bash
npm install && npm run demo && npm run verify
```

### Run All Unit, Property Fuzzer, CLI & MCP Tests
```bash
npm run test:all
```

### Start the Interactive Next.js Workbench
```bash
npm --prefix web install && npm run web
```
Open `http://localhost:3000` (includes 1-click live Testnet runner, `+1 bps` auditor tamper tester, CAP-0084 40-byte `W...` encoder, live RPC inspector, and optional Varial/Freighter wallet connect).

---

## Honest Disclosure (Scope & Limitations)
- **Default demo token:** The 1-command Friendbot demo uses Testnet's Native XLM SAC (`CDLZFC3...HCYSC`) so judges require zero manual trustline setup. The contract itself accepts any Stellar Asset Contract (`USDC`, `EURC`, `PYUSD`) via `token: Address` and enforces `TokenMismatch` on settlement (verified in `tests::multi_token`).
- **Privacy boundary:** Contract storage never holds plaintext invoice numbers, buyer names, face values, or lender fee bps — only BN254 Poseidon2 digests. Standard SAC token transfer amounts remain visible in token transfer events; hiding settlement transfer amounts themselves would pair ClearMux with Stellar Confidential Tokens in a future iteration.
- **Off-chain negotiation:** Invoice PDF delivery and bilateral bid negotiation occur off-chain; ClearMux enforces on-chain uniqueness, buyer attestation, atomic advance, selective auditor verification, and `W...` muxed repayment routing.

---

## Documentation
- [Architecture & State Diagrams](docs/ARCHITECTURE.md)
- [Protocol 25 BN254 Poseidon2 Specification](docs/PROTOCOL_25_POSEIDON2.md)
- [Protocol 30 CAP-0084 `W...` Muxed Contracts](docs/PROTOCOL_30_MUXED_CONTRACTS.md)
- [Security & Threat Model](docs/SECURITY_MODEL.md)
- [MCP Server & Autonomous Agent Guide](docs/MCP_AGENT_GUIDE.md)
- [Benchmarks & Footprint](docs/BENCHMARKS.md)
- [Full Contract & REST API Reference](docs/API_REFERENCE.md)
