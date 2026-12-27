# ClearMux

[![Live Demo](https://img.shields.io/badge/Live%20Demo-clearmux.vercel.app-1746d4)](https://clearmux.vercel.app)
[![CI](https://github.com/ODbeke/clearmux/actions/workflows/ci.yml/badge.svg)](https://github.com/ODbeke/clearmux/actions/workflows/ci.yml)
[![Protocol](https://img.shields.io/badge/Stellar-Protocol%2030%20Bell-0f141c)](#every-2026-stellar-primitive-it-uses)
[![Contract](https://img.shields.io/badge/Soroban%20WASM-20.4%20KB-1746d4)](#what-is-real-with-receipts)
[![Tests](https://img.shields.io/badge/tests-8%20Rust%20suites%20%2B%20200--op%20fuzzer-0c6e54)](#how-to-run)
[![License](https://img.shields.io/badge/license-MIT-6c788b)](LICENSE)

**One Soroban contract that mints $2^{64}$ self-routing `W...` checkout addresses — keeping your revenue split private, enforcing a live USD price floor, and refusing double-payments on-chain.**

Before Protocol 30 ("Bell", November 2026), classic Stellar accounts had `M...` multiplexed deposit addresses, while smart contracts (`C...`) did not. A platform that wanted per-order smart-contract settlement had to either deploy a contract per checkout or rely on external memo arguments — and every payout recipient and platform take-rate sat in plaintext contract storage.

ClearMux uses **Protocol 30 `W...` Muxed Contract Addresses (CAP-0084)** so one deployed contract issues a dedicated, memo-free `W...` address for every order, seals the downstream recipient wallets and fee percentage behind a **Protocol 25 BN254 Poseidon2 commitment (CAP-0075)**, and checks **Reflector SEP-40** at settlement so an order never clears below its quoted USD floor.

```text
one deployed C... contract  →  mints a W... address per order  →  checks Reflector USD floor & splits payment privately via Poseidon2, once
```

Built for **Stellar Hacks: Full Orbit** (December 2026). Deployed and verified on Stellar Testnet (Protocol 30) — **Live app: [https://clearmux.vercel.app](https://clearmux.vercel.app)** ([run a live Testnet split at `/try`](https://clearmux.vercel.app/try)).

---

## Try it in two minutes

| Step | What to do | What you should see |
| --- | --- | --- |
| 1 | Open **[https://clearmux.vercel.app](https://clearmux.vercel.app)** (or run locally with `npm --prefix web install && npm run web`) | Plain-English overview of the verified Testnet payment (`85.00 / 15.00 XLM` split, `0.00 XLM` custody) + collapsible technical proof drawer (`W...` address, Poseidon2 digest, tx links) |
| 2 | Click **Run a live test →** (`/try`) and hit **Run live test** (uses auto-funded Testnet sandbox wallets by default, or toggle custom `G...` payout wallets) | `open_route` (`ALLOW`) mints a fresh `W...` route and anchors the 32-byte BN254 Poseidon2 split digest on-chain |
| 3 | Settle the `W...` address once | `pay_muxed_route` (`SETTLED`) checks live Reflector `XLM/USD >= floor`, splits `85.00 + 15.00 XLM` directly to the recipients, and leaves `0.00 XLM` in the contract |
| 4 | Pay the same `W...` address a second time | `BLOCKED` / `REFUSE` — `Error(Contract, #3) · RouteAlreadyPaid` (`0` stroops moved) |
| 5 | Toggle **Check original (15.00%)** vs **Tamper (+0.01%)** in step `4` | `BLOCKED` (`SplitProofInvalid #11`) when the fee share is altered by `0.01%` (`1 bps`); `MATCHED` when the exact Poseidon2 pre-image is supplied |

Optional wallet mode: click **Connect wallet** in the top bar to open **Stellar Wallets Kit** (Varial, MetaMask Stellar, xBull, Albedo, LOBSTR) and sign `open_route` directly from your own Testnet wallet.

---

## What is real, with receipts

Every claim below can be re-checked against `soroban-testnet.stellar.org` in 4 seconds with `npm run verify` (no secret keys required).

| Claim | On-chain / measured evidence |
| --- | --- |
| **ClearMux Router live on Stellar Protocol 30 Testnet** | Contract [`CBW4RDZVMWM4GXWFXNT7UVZNRS2LZMZCQSC7WOOBFZL76CYGWNHG3JYD`](https://lab.stellar.org/r/testnet/contract/CBW4RDZVMWM4GXWFXNT7UVZNRS2LZMZCQSC7WOOBFZL76CYGWNHG3JYD) · Deploy tx [`ee254574...b62`](https://stellar.expert/explorer/testnet/tx/ee254574f19682aa79344ae0a72b84a9bb426b94226b076e4b78c5627fa36b62) · WASM `20,484 B` (`de2c5134...4549`) |
| **Route `#100001` opened with BN254 Poseidon2 split digest** | Explorer tx [`e743795d...a5fa`](https://stellar.expert/explorer/testnet/tx/e743795df27d28621d5125862d0bc9df9c6598bce884c637587441d35ce7a5fa) (Ledger `6415576`) · Digest `0x20a27fb6...727bfbc7` |
| **Dedicated Protocol 30 `W...` checkout address** | `WBW4RDZVMWM4GXWFXNT7UVZNRS2LZMZCQSC7WOOBFZL76CYGWNHG2AAAAAAAAAMGUFKKE` — verified on-chain via `verify_mux_target` |
| **Atomic 85/15 split settled via `W...` + live Reflector floor** | Explorer tx [`1648549b...d1ea`](https://stellar.expert/explorer/testnet/tx/1648549b67aa3126e20bebfa1be573646dbb7625ffd5ae72deda8f431233d1ea) (Ledger `6415578`) · Reflector `XLM/USD $0.117085 >= $0.111231` floor · `+85.00 XLM` primary, `+15.00 XLM` desk |
| **Duplicate payment to the same `W...` address refused** | Deterministic contract error `Error(Contract, #3)` (`RouteAlreadyPaid`); verified across 10 concurrent payers in [`double_pay_guard.rs`](contracts/clearmux/src/tests/double_pay_guard.rs) |
| **`+1 bps` split tampering refused by Protocol 25 Poseidon2** | Deterministic contract error `Error(Contract, #11)` (`SplitProofInvalid`); verified live via `npm run audit:verify` |
| **Zero contract custody across 200 randomized transitions** | `token.balance(contract_id) == 0` and exact token conservation after every step in [`property_invariants.rs`](contracts/clearmux/src/tests/property_invariants.rs) |

---

## Who it's for

- **Studios, agencies and marketplaces** that split client payments across contributors and a house desk, without publishing their take-rate table or contractor wallet directory in public contract storage.
- **SaaS and metered API merchants on Stellar** that want a unique, self-routing deposit address per order without deploying one smart contract per customer or reconciling missing memos.
- **Autonomous AI payment agents** paying bills on Stellar that retry after network timeouts — `RouteAlreadyPaid (#3)` makes double-paying a settled `W...` address impossible at the protocol layer, and agents inspect routes directly via ClearMux's 8-tool MCP server ([`mcp/`](mcp/src/index.mjs)) and [`/llms.txt`](web/public/llms.txt).

---

## How to run

**Prerequisites:** Node.js `22.12+`. *(Rust with `wasm32v1-none` and Stellar CLI `30.0.1+` are only needed if you want to recompile the contract.)*

### 1. One-command live Testnet demo & verification
Funds 4 ephemeral Testnet accounts via Horizon Friendbot, reads live Reflector `XLM/USD`, mints a fresh `W...` checkout route, proves `+1 bps` split tampering is refused, settles the 85/15 split on-chain, proves replay payment is refused, and independently re-verifies every receipt over Soroban RPC:

```bash
npm install && npm run demo && npm run verify
```

### 2. Start the web app locally (or open the live deployment)
Live deployment: **[https://clearmux.vercel.app](https://clearmux.vercel.app)** (`/try` for the interactive Testnet runner). To run locally:
```bash
npm --prefix web install && npm run web
```
Open `http://localhost:3000` (zero `.env` required; defaults to the live Protocol 30 Testnet deployment).

### 3. Run all contract, property fuzzer, CLI & MCP tests
```bash
npm run test:all
```

*(Optional environment overrides are documented in [`.env.example`](.env.example) — no private keys or secrets are used.)*

---

## Product behavior

| Situation | ClearMux behavior |
| --- | --- |
| Payer settles an open `W...` route with matching proof and live price $\ge$ floor | **SETTLED.** Splits funds directly `payer → primary` and `payer → fee_desk` in one ledger; contract retains `0`. |
| Payer or retrying agent pays an already-settled `W...` address | **REFUSE** (`RouteAlreadyPaid #3`). Zero stroops move. |
| Payer sends an unmuxed `C...`, a `M...` account, or another contract's `W...` | **REFUSE** (`InvalidMuxedAddress #9`). Validated via `MuxedAddress::address()` and `MuxedAddress::id()`. |
| Any party alters recipient addresses or `fee_bps` by even `1 bps` | **REFUSE** (`SplitProofInvalid #11`). On-chain BN254 Poseidon2 recomputation mismatches `split_commitment`. |
| Reflector SEP-40 price drops below `min_usd_price_14dec` (or feed is stale) | **REFUSE** (`BelowUsdFloor #15` / `OraclePriceStale #13`). |
| Merchant voids an unpaid route via `cancel_route` | **CANCELLED.** Subsequent payments refuse with `RouteCancelled #4`. Once paid, cancellation refuses. |

---

## Every 2026 Stellar primitive it uses

| 2026 Stellar capability | What ClearMux does with it | Where in code |
| --- | --- | --- |
| **Protocol 30 ("Bell" / CAP-0084)** `MuxedAddress` (`W...`) | Encodes `(contract_id, mux_id)` into one self-routing checkout strkey; validates `address() == current_contract_address()` and indexes storage by `u64` (never `MuxedAddress` as key) | [`mux.rs`](contracts/clearmux/src/mux.rs), [`mux.mjs`](scripts/lib/mux.mjs) |
| **Protocol 25 ("X-Ray" / CAP-0075)** `poseidon2_permutation` | Hashes `(sha256(primary), sha256(fee_desk), fee_bps, salt)` over `BN254` (`t=3, d=5, R_F=8, R_P=56`) with 253-bit masking (`< 2^253 < p`) | [`poseidon.rs`](contracts/clearmux/src/poseidon.rs), [`lib.rs`](contracts/clearmux/src/lib.rs) |
| **Protocol 26 ("Yardstick")** precise TTL control | Extends persistent route TTL to `1,555,200` ledgers (~90 days) so multi-week checkout links do not expire prematurely | [`storage.rs`](contracts/clearmux/src/storage.rs) |
| **Reflector SEP-40 Oracles** (`XLM/USD`, `EUR/USD`) | Enforces median price, freshness (`max_staleness_secs`), cross-oracle spread (`max_deviation_bps`), and per-route USD price floor | [`oracle.rs`](contracts/clearmux/src/oracle.rs), [`fx_guard_cli.mjs`](scripts/fx_guard_cli.mjs) |
| **Soroban RPC `getEvents`** | Streams typed `#[contractevent]` records (`route_opened`, `route_paid`, `route_cancelled_event`) live from Testnet RPC | [`events.rs`](contracts/clearmux/src/events.rs), [`events_cli.mjs`](scripts/events_cli.mjs) |
| **Stellar Wallets Kit v2.8** | Connects Varial (Freighter), MetaMask Stellar, xBull, Albedo and LOBSTR for live browser-signed `open_route` calls | [`walletsKit.ts`](web/src/lib/walletsKit.ts) |
| **AI Agent MCP + Skill + `llms.txt`** | 8-tool stdio MCP server (`clearmux-stellar-mcp`), installable Stellar Skill, and machine-readable `/llms.txt` | [`mcp/`](mcp/src/index.mjs), [`SKILL.md`](skills/clearmux-router/SKILL.md), [`llms.txt`](web/public/llms.txt) |

---

## What is real vs. not claimed

**Real and verified on Stellar Testnet:**
- Native CAP-0075 `poseidon2_permutation` execution, CAP-0084 `W...` address extraction, live Reflector SEP-40 `XLM/USD` & `EUR/USD` reads, atomic SAC split transfers, `0.00` contract custody, and live Soroban RPC `getEvents` indexing.

**Stated plainly (privacy & scope boundary):**
- **Open-route privacy vs. settlement transfer logs:** While a `W...` route is `Open` (or `Cancelled`), neither the downstream recipient addresses nor `fee_bps` exist anywhere on-chain — only the 32-byte Poseidon2 commitment. At the moment `pay_muxed_route` settles, standard Stellar Asset Contract (`SAC`) token transfers emit public transfer amounts to the recipients. Hiding the post-settlement transfer amounts themselves would require pairing ClearMux with OpenZeppelin Confidential Tokens once out of developer preview.
- **Demo settlement asset:** `npm run demo` uses Testnet's Native XLM SAC (`CDLZFC3...HCYSC`) so judges can run one command without setting up custom asset trustlines; the contract itself accepts any Stellar Asset Contract (`USDC`, `EURC`, `PYUSD`) via `token: Address`.
- **Not claimed:** Mainnet deployment, fiat off-ramps, or custodial escrow.

---

## Repository map

- [`contracts/clearmux/`](contracts/clearmux/src/lib.rs) — Soroban Protocol 30 contract (`no_std`, 10 entrypoints) + 8 modular test suites & 200-step property fuzzer
- [`scripts/`](scripts/demo_testnet.mjs) — `demo_testnet.mjs`, `verify_testnet.mjs`, `fx_guard_cli.mjs`, `events_cli.mjs`, `audit_cli.mjs`, `mux_tool.mjs`
- [`mcp/`](mcp/src/index.mjs) — Zero-build 8-tool stdio Model Context Protocol server + integration tests
- [`web/`](web/src/app/page.tsx) — Next.js 15 web app (`/` Overview + `/try` Live Testnet Sandbox) & Soroban Testnet API routes
- [`docs/`](docs/ARCHITECTURE.md) — [Architecture](docs/ARCHITECTURE.md) · [Protocol 25 Poseidon2](docs/PROTOCOL_25_POSEIDON2.md) · [Protocol 30 `W...` Layout](docs/PROTOCOL_30_MUXED_CONTRACTS.md) · [Security Model](docs/SECURITY_MODEL.md) · [API Reference](docs/API_REFERENCE.md)

## License

[MIT](LICENSE)
