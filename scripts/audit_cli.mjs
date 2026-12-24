import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Contract, nativeToScVal } from "@stellar/stellar-sdk";
import { VIEWER_PUBLIC_KEY } from "./lib/constants.mjs";
import { simulateRead } from "./lib/soroban.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const proof = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../testnet-proof.json"), "utf8")
);

async function main() {
  const contract = new Contract(proof.contractId);
  const { poseidon2Fingerprint, advanceAStroops, feeBpsA, auditorSaltHex } =
    proof.invoiceDemo;

  const fp = Buffer.from(poseidon2Fingerprint.slice(2), "hex");
  const salt = Buffer.from(auditorSaltHex.slice(2), "hex");

  const ok = await simulateRead(VIEWER_PUBLIC_KEY, contract, "verify_terms_commitment", [
    nativeToScVal(fp, { type: "bytes" }),
    nativeToScVal(BigInt(advanceAStroops), { type: "i128" }),
    nativeToScVal(feeBpsA, { type: "u32" }),
    nativeToScVal(salt, { type: "bytes" }),
  ]);

  const bad = await simulateRead(VIEWER_PUBLIC_KEY, contract, "verify_terms_commitment", [
    nativeToScVal(fp, { type: "bytes" }),
    nativeToScVal(BigInt(advanceAStroops), { type: "i128" }),
    nativeToScVal(feeBpsA + 1, { type: "u32" }),
    nativeToScVal(salt, { type: "bytes" }),
  ]);

  console.log("ClearMux Selective Auditor Disclosure Check (Live Stellar Testnet)");
  console.log(`  Fingerprint       : ${poseidon2Fingerprint}`);
  console.log(`  Exact (${feeBpsA} bps)   : ${ok ? "VERIFIED (true)" : "FAILED"}`);
  console.log(`  Tampered (${feeBpsA + 1} bps): ${bad ? "UNEXPECTED" : "REJECTED (false)"}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
