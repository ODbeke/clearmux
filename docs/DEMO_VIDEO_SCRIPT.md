# Optional 90-Second Demo Walkthrough (ClearMux)

## 0:00 – 0:18 | Why Protocol 30 `W...` Changes Checkout on Stellar
"Before Protocol 30, classic Stellar accounts had `M...` multiplexed deposit addresses, while smart contracts didn't. Platforms either deployed a separate contract per checkout or relied on memos — and every downstream payout split sat in plaintext storage. ClearMux turns one 20-kilobyte contract into $2^{64}$ self-routing `W...` checkout addresses."

## 0:18 – 0:48 | The Clearing Voucher (Show `http://localhost:3005`)
- Point to **Clearing Voucher · Route `#100001`**: show the 69-character Protocol 30 `W...` address and its 40-byte CAP-0084 split (`32B contract hash` + `8B route ID`).
- Point to **Visible on Stellar Ledger** vs **Sealed Until Settlement**: on-chain route storage holds only the 32-byte Protocol 25 BN254 Poseidon2 digest and Reflector USD floor — never the downstream recipient wallets or the 85/15 fee split.

## 0:48 – 1:18 | Four Deterministic Chain Checks
- Click **Run live clearing cycle on Testnet**:
  1. `01 · open_route` -> `ALLOW` (mints fresh `W...` route).
  2. `02 · pay_muxed_route` -> `SETTLED` (checks Reflector `XLM/USD >= floor`, splits `85.00 + 15.00 XLM`, leaves `0.00` in contract).
  3. `03 · replay same W...` -> `REFUSE` (`RouteAlreadyPaid`).
  4. `04 · split proof` -> toggle **Honest (1500)** (`MATCH`) vs **Tamper (+1)** (`REFUSE · SplitProofInvalid`).

## 1:18 – 1:30 | One-Command Judge Verification
"Judges can reproduce every check in one command with `npm install && npm run demo && npm run verify`, or connect agents via the 8-tool MCP server and `/llms.txt`."
