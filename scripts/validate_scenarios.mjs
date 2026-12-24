import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CONTRACT_ID } from "./lib/constants.mjs";
import { decodeMuxedContractAddress, encodeMuxedContractAddress } from "./lib/mux.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCENARIOS_DIR = path.resolve(__dirname, "../scenarios");

const files = fs
  .readdirSync(SCENARIOS_DIR)
  .filter((f) => f.endsWith(".json"))
  .sort();

assert.ok(files.length >= 3, "Expected at least 3 checkout route presets");

const seenMuxIds = new Set();

for (const file of files) {
  const data = JSON.parse(fs.readFileSync(path.join(SCENARIOS_DIR, file), "utf8"));
  const amt = BigInt(data.amountStroops);
  assert.ok(amt > 0n, `Invalid amount in ${file}`);
  assert.ok(data.feeBps >= 0 && data.feeBps <= 10000, `Invalid feeBps in ${file}`);
  assert.ok(!seenMuxIds.has(data.muxId), `Duplicate muxId in ${file}`);
  seenMuxIds.add(data.muxId);

  const wAddr = encodeMuxedContractAddress(CONTRACT_ID, data.muxId);
  const decoded = decodeMuxedContractAddress(wAddr);
  assert.equal(decoded.muxId, data.muxId);
  console.log(`[OK] ${data.presetId} -> ${wAddr}`);
}
