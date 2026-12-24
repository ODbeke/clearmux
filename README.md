# ClearMux

[![ClearMux CI](https://github.com/ODbeke/clearmux/actions/workflows/ci.yml/badge.svg)](https://github.com/ODbeke/clearmux/actions/workflows/ci.yml)

**Private Invoice Uniqueness Registry, Reflector SEP-40 FX Guard & Muxed Repayment Router on Stellar Protocol 30 ("Bell").**

> Finance every emerging-market SME invoice **strictly once** — without exposing invoice numbers, buyer identities, face values, or competing lenders' discount terms on-chain.

---

## Live Stellar Testnet Deployment (Protocol 30 "Bell")

| Artifact | Value |
| --- | --- |
| **Network** | Stellar Testnet (Protocol 30 "Bell") |
| **Contract ID (v3 — 15 functions)** | [`CDTRVFTFCQ5GOD5JVFTEC3HY2MXJFEBRTUUPDE7AP4ED7UFOTR3YLM7B`](https://lab.stellar.org/r/testnet/contract/CDTRVFTFCQ5GOD5JVFTEC3HY2MXJFEBRTUUPDE7AP4ED7UFOTR3YLM7B) |
| **WASM Hash** | `8f994a628892cd0f21797cf026d047192e206287d5b684e033aee6aaad0d6ab6` (`23,192 bytes` optimized) |
| **Deploy Tx** | [`154b6d24cf665eb092ef66c87f0424be862c07bc18f6cff55a7ec515fe722d2f`](https://stellar.expert/explorer/testnet/tx/154b6d24cf665eb092ef66c87f0424be862c07bc18f6cff55a7ec515fe722d2f) |
| **Tx 1 — Register (Poseidon2)** | [`091750acd1838c4a7e0e10c161bcd2b964411ff9fe87c2fa9c62b41ab1a80945`](https://stellar.expert/explorer/testnet/tx/091750acd1838c4a7e0e10c161bcd2b964411ff9fe87c2fa9c62b41ab1a80945) |
| **Tx 2 — Buyer Attest** | [`2c36e756a8ca05f332eaebb549f92f53874f3b92b928243a7454ee96afec2b3b`](https://stellar.expert/explorer/testnet/tx/2c36e756a8ca05f332eaebb549f92f53874f3b92b928243a7454ee96afec2b3b) |
| **Tx 3 — Lender A Finances (`mux_id=100001`)** | [`326b5d0a7426d81b4a31e224a1495dcc3ea06b626fd33f8a1a4ef1f9b1e34c7d`](https://stellar.expert/explorer/testnet/tx/326b5d0a7426d81b4a31e224a1495dcc3ea06b626fd33f8a1a4ef1f9b1e34c7d) |
| **Lender B Double-Finance Attempt** | **Blocked on-chain:** `Error(Contract, #4)` (`ClearMuxError::AlreadyFinanced`) |
| **Selective Auditor Terms Proof** | **Verified on-chain (`true`); `+1 bps` tampered fee rejected (`false`)** |
| **Reflector SEP-40 FX Guard** | **Verified live on Testnet against Reflector Fiat (`EUR/USD`) & Crypto (`XLM/USD`)** |
| **Protocol 30 `W...` Repayment Address** | `WDTRVFTFCQ5GOD5JVFTEC3HY2MXJFEBRTUUPDE7AP4ED7UFOTR3YKAAAAAAAAAMGUF3KW` |
| **Tx 4 — Buyer Settles via `W...` Address** | [`cc01298a53ca405c286fff086ce11cdfc0e58b054e5a576815647364e28e6a83`](https://stellar.expert/explorer/testnet/tx/cc01298a53ca405c286fff086ce11cdfc0e58b054e5a576815647364e28e6a83) |

---

## What It Does & Who It Is For

**Who it is for:** Emerging-market SME suppliers (e.g., Nigerian, Kenyan, Ghanaian, and Brazilian exporters) seeking working capital against buyer-approved receivables, and credit funds / factoring desks requiring cryptographic protection against **double-financing fraud** (the failure behind the multi-billion-dollar First Brands and Tricolor collapses).

**How ClearMux combines Stellar's 2026 upgrades:**
1. **Protocol 25 ("X-Ray" / CAP-0075) Native BN254 Poseidon2 (`poseidon2_permutation`):**
   - Commits each invoice to a deterministic 32-byte BN254 Poseidon2 `fingerprint` and hides the winning lender's discount rate behind a salted `terms_commitment`, with `verify_terms_commitment` for selective auditor disclosure.
2. **Protocol 30 ("Bell" / CAP-0084) Muxed Contract Addresses (`W...`):**
   - Every financed invoice gets a unique 64-bit `repayment_mux_id`, generating a dedicated **`W...` muxed contract address** encoding `(contract_id, repayment_mux_id)` so one contract routes millions of virtual invoice repayments atomically.
3. **Multi-Oracle SEP-40 / Reflector FX Price & Staleness Guard:**
   - `quote_fx_price_guard` and `finance_invoice_fx_guarded` read 1..=N SEP-40 oracles (connected live to Reflector Fiat & Crypto feeds on Testnet), enforce `max_staleness_secs` and `max_deviation_bps`, and compute the median price before advancing capital on cross-currency invoices.
4. **Protocol 26 ("Yardstick") 90-Day TTL + Soroban RPC `getEvents` + Stellar Wallets Kit:**
   - Extends persistent state TTL to `1,555,200` ledgers (~90 days), streams typed contract events via Soroban RPC `getEvents`, and supports multi-wallet browser signing (Varial, MetaMask Stellar, xBull, Albedo, LOBSTR) via `@creit.tech/stellar-wallets-kit`.
5. **AI Credit Agent Tooling (10-Tool MCP Server + Stellar Skill + `/llms.txt`):**
   - Ships with a zero-build stdio MCP server (`mcp/src/index.mjs`), an Agent Skill (`skills/clearmux-factoring/SKILL.md`), and `/llms.txt`.

---

## How to Run

### Prerequisites
- **Node.js `22.12+`**
- *(Optional, only if rebuilding the Rust contract)* Rust (`wasm32v1-none`) and **Stellar CLI `30.0.1+`**

### One-Command Live Testnet Proof + Reflector FX Guard + RPC Events (CLI)
```bash
npm install && npm run demo && npm run verify && npm run fx:quote && npm run events
```

### Run All 16 Soroban Rust Suites (incl. 200-Step Property Fuzzer), CLI & 10-Tool MCP Tests
```bash
npm run test:all
```

### Start the Interactive Next.js Workbench
```bash
npm --prefix web install && npm run web
```
Open `http://localhost:3000` (includes 1-click live Testnet runner, Stellar Wallets Kit multi-wallet signing, Reflector SEP-40 FX Guard, live Soroban RPC event stream, `+1 bps` auditor tamper tester, and CAP-0084 40-byte `W...` encoder).

---

## Honest Disclosure (Scope & Limitations)
- **Default demo token:** The 1-command Friendbot demo uses Testnet's Native XLM SAC (`CDLZFC3...HCYSC`) so judges require zero manual trustline setup. The contract accepts any Stellar Asset Contract (`USDC`, `EURC`, `PYUSD`) and enforces `TokenMismatch` on settlement.
- **Privacy boundary:** Contract storage never stores plaintext invoice numbers, buyer names, face values, or lender fee bps — only BN254 Poseidon2 digests. Standard SAC token transfer amounts remain visible in token transfer events unless paired with OpenZeppelin Confidential Tokens in a future iteration.
- **Off-chain negotiation:** Invoice PDF exchange and bilateral bid negotiation happen off-chain; ClearMux enforces on-chain uniqueness, buyer attestation, FX staleness/spread guards, atomic advance, selective auditor verification, and `W...` muxed repayment routing.

---

## Documentation
- [Architecture & State Diagrams](docs/ARCHITECTURE.md)
- [Protocol 25 BN254 Poseidon2 Specification](docs/PROTOCOL_25_POSEIDON2.md)
- [Protocol 30 CAP-0084 `W...` Muxed Contracts](docs/PROTOCOL_30_MUXED_CONTRACTS.md)
- [Security & Threat Model](docs/SECURITY_MODEL.md)
- [MCP Server & Autonomous Agent Guide](docs/MCP_AGENT_GUIDE.md)
- [Benchmarks & Footprint](docs/BENCHMARKS.md)
- [Full Contract & REST API Reference](docs/API_REFERENCE.md)
