# ClearMux MCP Server & Autonomous Agent Guide

ClearMux packages its Protocol 25 and Protocol 30 primitives as an 8-tool **Model Context Protocol (MCP)** stdio server (`mcp/src/index.mjs`), allowing AI credit underwriters and corporate treasury agents to verify invoice uniqueness and route repayments without custom SDK glue.

## Quick Configuration (Claude Desktop / Cursor / Antigravity)

```json
{
  "mcpServers": {
    "clearmux-stellar": {
      "command": "node",
      "args": ["/absolute/path/to/clearmux/mcp/src/index.mjs"],
      "env": {
        "STELLAR_RPC_URL": "https://soroban-testnet.stellar.org",
        "CLEARMUX_CONTRACT_ID": "CC44DRYFXTYANS7GVJFRWF6RL5X6TKDAIS5RTN2A45R7Y4FGQS27IGY5"
      }
    }
  }
}
```

## Available MCP Tools (8)
1. `clearmux_compute_fingerprint` — Derives the BN254 Poseidon2 uniqueness key via Soroban RPC simulation.
2. `clearmux_check_uniqueness` — O(1) check returning `eligibleToFinance` and `alreadyFinancedOrSettled`.
3. `clearmux_compute_terms_commitment` — Computes a salted Poseidon2 commitment for private bid terms.
4. `clearmux_verify_terms_audit` — Verifies selective auditor disclosure against on-chain `verify_terms_commitment`.
5. `clearmux_encode_w_address` — Encodes `(contractId, muxId)` into a CAP-0084 `W...` strkey.
6. `clearmux_decode_w_address` — Decodes a `W...` strkey and optionally validates it via `verify_mux_target` on-chain.
7. `clearmux_inspect_invoice` — Queries full on-chain `InvoiceRecord` by `W...`, `mux_id`, or `0x...` fingerprint.
8. `clearmux_get_stats` — Returns live Protocol 30 registry funnel metrics.
