# Optional 90-Second Demo Video Script (ClearMux)

> Note: Demo video is optional for Stellar Hacks: Full Orbit, so keep it tight, terminal-and-chain-first, under 90 seconds.

## 0:00 – 0:18 | The Problem
"Double-financed invoices caused the multi-billion-dollar First Brands and Tricolor collapses — and they lock emerging-market SME suppliers out of affordable credit because lenders refuse to fund receivables without knowing if another lender already financed them. Yet suppliers and lenders won't publish invoice amounts or private discount rates on a public blockchain."

## 0:18 – 0:45 | The Stellar '26 Solution (Show Split Privacy Panel)
"ClearMux solves this in one 17-kilobyte Soroban contract using two 2026 Stellar upgrades:
First, **Protocol 25's native BN254 Poseidon2 host function** commits each invoice to a deterministic 32-byte fingerprint and hides the winning lender's discount rate behind a salted Poseidon2 commitment.
Second, **Protocol 30's new `W...` Muxed Contract Addresses** give every financed invoice its own virtual repayment address inside a single contract."

## 0:45 – 1:15 | Live Testnet Proof & Tamper Test (Show Workbench)
- Click **Execute Live on Stellar Testnet**: show the 4 confirmed Stellar Expert transaction links (`register`, `attest`, `finance` by Lender A, and `settle` via the `W...` muxed contract address) alongside Lender B's deterministic `Error(Contract, #4) — AlreadyFinanced` block.
- Scroll to **Selective Auditor Disclosure**: click **Test Honest (500 bps)** -> `ON-CHAIN POSEIDON2 AUDIT MATCH (true)`. Click **Tamper (+1 bps)** -> `TAMPERING DETECTED (false)`.

## 1:15 – 1:30 | One-Command Judge Verification & MCP
"Judges can verify everything in one command with `npm install && npm run demo && npm run verify`, or connect any AI credit agent via our 8-tool MCP server and `/llms.txt`."
