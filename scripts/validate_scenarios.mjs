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

assert.ok(files.length >= 4, "Expected at least 4 trade-finance scenarios");

const seenMuxIds = new Set();

for (const file of files) {
  const data = JSON.parse(fs.readFileSync(path.join(SCENARIOS_DIR, file), "utf8"));
  const face = BigInt(data.faceValueStroops);
  const adv = BigInt(data.advanceStroops);
  assert.ok(face > 0n && adv > 0n && adv < face, `Invalid amounts in ${file}`);
  assert.ok(!seenMuxIds.has(data.assignedMuxId), `Duplicate mux_id in ${file}`);
  seenMuxIds.add(data.assignedMuxId);

  const wAddr = encodeMuxedContractAddress(CONTRACT_ID, data.assignedMuxId);
  const decoded = decodeMuxedContractAddress(wAddr);
  assert.equal(decoded.muxId, data.assignedMuxId);
  console.log(`[OK] ${data.scenarioId} -> ${wAddr}`);
}
