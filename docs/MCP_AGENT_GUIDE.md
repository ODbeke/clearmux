# ClearMux MCP Server & Agent Guide

ClearMux packages its Protocol 25, Protocol 30, Soroban RPC `getEvents`, and Reflector SEP-40 primitives as an **8-tool Model Context Protocol (MCP)** stdio server (`mcp/src/index.mjs`).

## Configuration (Claude Desktop / Cursor / Antigravity)

```json
{
  "mcpServers": {
    "clearmux-stellar": {
      "command": "node",
      "args": ["/absolute/path/to/clearmux/mcp/src/index.mjs"],
      "env": {
        "STELLAR_RPC_URL": "https://soroban-testnet.stellar.org",
        "CLEARMUX_CONTRACT_ID": "CBW4RDZVMWM4GXWFXNT7UVZNRS2LZMZCQSC7WOOBFZL76CYGWNHG3JYD"
      }
    }
  }
}
```

## Tools (8)
1. `clearmux_compute_split_commitment` — Computes salted BN254 Poseidon2 split digest via Soroban RPC.
2. `clearmux_verify_split_receipt` — Verifies selective split receipt against on-chain `verify_split_commitment`.
3. `clearmux_inspect_route` — Reads `CheckoutRoute` state (`Open`, `Paid`, `Cancelled`) by `W...` or `muxId`.
4. `clearmux_encode_w_address` — Encodes `(contractId, muxId)` into a CAP-0084 `W...` strkey.
5. `clearmux_decode_w_address` — Decodes a `W...` strkey and optionally validates via `verify_mux_target`.
6. `clearmux_quote_fx_guard` — Queries live Reflector SEP-40 `XLM/USD` or `EUR/USD` feeds via `quote_fx_price_guard`.
7. `clearmux_query_events` — Streams `route_opened`, `route_paid`, and `route_cancelled_event` records from Soroban RPC.
8. `clearmux_get_stats` — Returns live Protocol 30 router counters and settled volume.
