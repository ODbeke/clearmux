import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Address, Contract, nativeToScVal } from "@stellar/stellar-sdk";
import { VIEWER_PUBLIC_KEY } from "./lib/constants.mjs";
import { simulateRead } from "./lib/soroban.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const proof = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../testnet-proof.json"), "utf8")
);

async function main() {
  const contract = new Contract(proof.contractId);
  const { muxId, feeBps, receiptSalt } = proof.route;
  const salt = Buffer.from(receiptSalt.slice(2), "hex");

  const ok = await simulateRead(VIEWER_PUBLIC_KEY, contract, "verify_split_commitment", [
    nativeToScVal(BigInt(muxId), { type: "u64" }),
    new Address(proof.actors.primaryRecipient).toScVal(),
    new Address(proof.actors.feeRecipient).toScVal(),
    nativeToScVal(feeBps, { type: "u32" }),
    nativeToScVal(salt, { type: "bytes" }),
  ]);

  const bad = await simulateRead(VIEWER_PUBLIC_KEY, contract, "verify_split_commitment", [
    nativeToScVal(BigInt(muxId), { type: "u64" }),
    new Address(proof.actors.primaryRecipient).toScVal(),
    new Address(proof.actors.feeRecipient).toScVal(),
    nativeToScVal(feeBps + 1, { type: "u32" }),
    nativeToScVal(salt, { type: "bytes" }),
  ]);

  console.log("ClearMux Selective Split Receipt Check (Live Stellar Testnet)");
  console.log(`  Route Mux ID      : ${muxId}`);
  console.log(`  Exact (${feeBps} bps)  : ${ok ? "ALLOW / MATCH (true)" : "FAILED"}`);
  console.log(`  Tampered (${feeBps + 1} bps): ${bad ? "UNEXPECTED" : "REFUSE / MISMATCH (false)"}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
