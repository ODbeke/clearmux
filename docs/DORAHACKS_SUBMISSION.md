# DoraHacks BUIDL Submission Copy (Stellar Hacks: Full Orbit)

## Project Title
ClearMux

## One-Line Tagline
One Soroban contract minting 2^64 self-routing Protocol 30 `W...` checkout addresses — with BN254 Poseidon2 private revenue splits, Reflector USD floors, and on-chain double-pay refusal.

## Tech Tags
`Stellar`, `Soroban`, `Rust`, `Protocol 30`, `Poseidon2`, `ZK`, `Payments`, `DeFi`, `AI Agents`, `MCP`

## Full BUIDL Description (Copy-Paste Markdown)

### Thesis
Before Protocol 30 ("Bell", November 2026), classic Stellar accounts had `M...` multiplexed deposit addresses, while smart contracts (`C...`) did not. Platforms wanting per-order smart-contract settlement had to deploy a contract per checkout or rely on external memo arguments — while exposing every payout recipient and platform take-rate in plaintext contract storage.

**ClearMux** combines **Protocol 30 `W...` Muxed Contract Addresses (CAP-0084)**, **Protocol 25 BN254 Poseidon2 (CAP-0075)**, and **Reflector SEP-40 Oracles** inside one non-custodial 20.4 KB Soroban contract:

```text
one deployed C... contract  →  mints a W... address per order  →  checks Reflector USD floor & splits payment privately via Poseidon2, once
```

### What It Does
1. **Self-Routing `W...` Checkout Addresses (Protocol 30 CAP-0084):** `open_route` allocates a 64-bit `mux_id` encoding a dedicated `W...` strkey (`32B contract hash || 8B route ID`) — no memo to forget, no per-order contract deployment, and full CAP-0084 storage-key compliance (`DataKey::Route(u64)`).
2. **Sealed Revenue-Split Commitments (Protocol 25 CAP-0075):** Downstream recipient addresses and platform `fee_bps` are hashed via native `poseidon2_permutation` over `BN254`. Altering the split by even `1 bps` reverts settlement with `SplitProofInvalid (#11)`.
3. **Live USD Floor Protection (Reflector SEP-40):** `pay_muxed_route` reads live Reflector `XLM/USD` (or `EUR/USD`), enforces freshness and cross-feed spread bounds, and refuses settlement if price drops below `min_usd_price_14dec` (`BelowUsdFloor #15`).
4. **Protocol-Level Single-Pay Guarantee & Zero Custody:** Funds split directly `payer -> primary` and `payer -> fee_desk` (`0.00` retained in contract, verified across a 200-step state-machine fuzzer). Paying a settled `W...` address twice refuses with `RouteAlreadyPaid (#3)`.
5. **AI Agent & Multi-Wallet Ready:** Ships with an 8-tool stdio MCP server (`mcp/src/index.mjs`), Stellar Skill (`skills/clearmux-router/SKILL.md`), `/llms.txt`, and **Stellar Wallets Kit v2.8** browser signing.

### Live Demo & Stellar Testnet Receipts (Protocol 30)
- **Live Web App:** https://clearmux.vercel.app (Interactive Testnet Runner: https://clearmux.vercel.app/try)
- **Contract ID:** `CBW4RDZVMWM4GXWFXNT7UVZNRS2LZMZCQSC7WOOBFZL76CYGWNHG3JYD`
- **Deploy Tx:** `ee254574f19682aa79344ae0a72b84a9bb426b94226b076e4b78c5627fa36b62`
- **Open Route `#100001` Tx:** `e743795df27d28621d5125862d0bc9df9c6598bce884c637587441d35ce7a5fa`
- **Generated Protocol 30 `W...` Address:** `WBW4RDZVMWM4GXWFXNT7UVZNRS2LZMZCQSC7WOOBFZL76CYGWNHG2AAAAAAAAAMGUFKKE`
- **Atomic 85/15 Split Settlement Tx:** `1648549b67aa3126e20bebfa1be573646dbb7625ffd5ae72deda8f431233d1ea`

### One-Command Judge Verification
```bash
npm install && npm run demo && npm run verify
```
