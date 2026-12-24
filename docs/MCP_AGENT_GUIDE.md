# ClearMux MCP Server & Autonomous Agent Guide

ClearMux packages its Protocol 25, Protocol 30, Soroban RPC `getEvents`, and Reflector SEP-40 primitives as a **10-tool Model Context Protocol (MCP)** stdio server (`mcp/src/index.mjs`).

## Quick Configuration (Claude Desktop / Cursor / Antigravity)

```json
{
  "mcpServers": {
    "clearmux-stellar": {
      "command": "node",
      "args": ["/absolute/path/to/clearmux/mcp/src/index.mjs"],
      "env": {
        "STELLAR_RPC_URL": "https://soroban-testnet.stellar.org",
        "CLEARMUX_CONTRACT_ID": "CDTRVFTFCQ5GOD5JVFTEC3HY2MXJFEBRTUUPDE7AP4ED7UFOTR3YLM7B"
      }
    }
  }
}
```

## Available MCP Tools (10)
1. `clearmux_compute_fingerprint` — Derives BN254 Poseidon2 uniqueness key via Soroban RPC.
2. `clearmux_check_uniqueness` — O(1) pre-flight check (`eligibleToFinance`, `alreadyFinancedOrSettled`).
3. `clearmux_compute_terms_commitment` — Computes salted Poseidon2 commitment for private bid terms.
4. `clearmux_verify_terms_audit` — Verifies selective auditor disclosure against on-chain `verify_terms_commitment`.
5. `clearmux_encode_w_address` — Encodes `(contractId, muxId)` into a CAP-0084 `W...` strkey.
6. `clearmux_decode_w_address` — Decodes a `W...` strkey and optionally validates via `verify_mux_target`.
7. `clearmux_inspect_invoice` — Queries full on-chain `InvoiceRecord` by `W...`, `mux_id`, or `0x...` fingerprint.
8. `clearmux_get_stats` — Returns live Protocol 30 registry funnel metrics.
9. `clearmux_query_events` — Streams decoded contract events directly from Soroban RPC `getEvents`.
10. `clearmux_quote_fx_guard` — Queries live Reflector SEP-40 Fiat & Crypto feeds via `quote_fx_price_guard`.
