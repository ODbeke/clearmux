#!/usr/bin/env node
import readline from "node:readline";
import { handleJsonRpcMessage } from "./protocol.mjs";

const rl = readline.createInterface({
  input: process.stdin,
  terminal: false,
});

rl.on("line", async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    const parsed = JSON.parse(trimmed);
    const response = await handleJsonRpcMessage(parsed);
    if (response) {
      process.stdout.write(`${JSON.stringify(response)}\n`);
    }
  } catch (err) {
    process.stdout.write(
      `${JSON.stringify({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error" },
      })}\n`
    );
  }
});
