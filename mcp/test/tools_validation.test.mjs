import assert from "node:assert/strict";
import test from "node:test";
import { handleJsonRpcMessage } from "../src/protocol.mjs";

test("MCP rejects unknown tool names with structured isError payload", async () => {
  const res = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 10,
    method: "tools/call",
    params: {
      name: "clearmux_nonexistent_tool",
      arguments: {},
    },
  });
  assert.equal(res.result.isError, true);
  assert.match(res.result.content[0].text, /Unknown ClearMux MCP tool/);
});

test("MCP rejects malformed fingerprint hex in clearmux_check_uniqueness", async () => {
  const res = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 11,
    method: "tools/call",
    params: {
      name: "clearmux_check_uniqueness",
      arguments: { fingerprintHex: "0x1234" },
    },
  });
  assert.equal(res.result.isError, true);
  assert.match(res.result.content[0].text, /64 hex characters/);
});

test("MCP rejects unknown JSON-RPC methods with -32601 error code", async () => {
  const res = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 12,
    method: "resources/unknown",
  });
  assert.equal(res.error.code, -32601);
});
