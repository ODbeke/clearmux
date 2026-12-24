import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { handleJsonRpcMessage } from "../src/protocol.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENTRY = path.resolve(__dirname, "../src/index.mjs");

test("MCP initialize and tools/list expose all 8 ClearMux router tools", async () => {
  const initRes = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: { protocolVersion: "2024-11-05" },
  });
  assert.equal(initRes.result.serverInfo.name, "clearmux-stellar-mcp");

  const listRes = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 2,
    method: "tools/list",
  });
  assert.equal(listRes.result.tools.length, 8);
});

test("MCP encode & decode Protocol 30 W... muxed contract addresses roundtrip", async () => {
  const enc = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 3,
    method: "tools/call",
    params: {
      name: "clearmux_encode_w_address",
      arguments: { muxId: 100001 },
    },
  });
  const encoded = JSON.parse(enc.result.content[0].text);
  assert.ok(encoded.muxedContractAddress.startsWith("W"));

  const dec = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 4,
    method: "tools/call",
    params: {
      name: "clearmux_decode_w_address",
      arguments: { wAddress: encoded.muxedContractAddress },
    },
  });
  const decoded = JSON.parse(dec.result.content[0].text);
  assert.equal(decoded.muxId, 100001);
  assert.equal(decoded.contractId, encoded.contractId);
});

test("MCP stdio process responds cleanly over newline-delimited JSON-RPC", async () => {
  const child = spawn(process.execPath, [ENTRY], {
    stdio: ["pipe", "pipe", "pipe"],
  });

  const reply = await new Promise((resolve, reject) => {
    child.stdout.once("data", (chunk) => {
      resolve(JSON.parse(String(chunk).trim()));
    });
    child.once("error", reject);
    child.stdin.write(
      `${JSON.stringify({ jsonrpc: "2.0", id: 99, method: "ping" })}\n`
    );
  });

  child.kill();
  assert.equal(reply.id, 99);
  assert.deepEqual(reply.result, {});
});
