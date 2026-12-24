import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Address, Contract, nativeToScVal } from "@stellar/stellar-sdk";
import { decodeMuxedContractAddress } from "./lib/mux.mjs";
import { simulateRead } from "./lib/soroban.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

async function main() {
  const proofPath = path.join(ROOT, "testnet-proof.json");
  if (!fs.existsSync(proofPath)) {
    throw new Error("testnet-proof.json not found. Run `npm run demo` first.");
  }
  const proof = JSON.parse(fs.readFileSync(proofPath, "utf8"));
  const contract = new Contract(proof.contractId);

  console.log(`Verifying ClearMux receipt on ${proof.network}...`);
  console.log(`Contract: ${proof.contractId}`);

  // 1. Off-chain CAP-0084 W... strkey check
  const wAddr = proof.route.muxedAddress;
  const decoded = decodeMuxedContractAddress(wAddr);
  if (decoded.contractId !== proof.contractId || decoded.muxId !== proof.route.muxId) {
    throw new Error("Muxed contract address mismatch");
  }
  console.log(`  [OK] W... decodes to (${decoded.contractId}, mux_id=${decoded.muxId})`);

  // 2. On-chain CAP-0084 verify_mux_target check
  const onChainMux = await simulateRead(
    proof.actors.merchant,
    contract,
    "verify_mux_target",
    [Address.fromString(wAddr).toScVal()]
  );
  if (Number(onChainMux.mux_id) !== proof.route.muxId) {
    throw new Error("On-chain verify_mux_target mismatch");
  }
  console.log(`  [OK] On-chain verify_mux_target confirmed mux_id=${onChainMux.mux_id}`);

  // 3. On-chain route state check
  const route = await simulateRead(proof.actors.merchant, contract, "get_route", [
    nativeToScVal(BigInt(proof.route.muxId), { type: "u64" }),
  ]);
  if (Number(route.status) !== 2) {
    throw new Error(`Expected status=2 (Paid), got ${route.status}`);
  }
  console.log(`  [OK] On-chain route status=2 (Paid) at timestamp=${route.paid_at}`);

  // 4. On-chain Poseidon2 receipt proof (+1 bps tamper flip)
  const saltBuf = Buffer.from(proof.route.receiptSalt.slice(2), "hex");
  const honest = await simulateRead(
    proof.actors.merchant,
    contract,
    "verify_split_commitment",
    [
      nativeToScVal(BigInt(proof.route.muxId), { type: "u64" }),
      new Address(proof.actors.primaryRecipient).toScVal(),
      new Address(proof.actors.feeRecipient).toScVal(),
      nativeToScVal(proof.route.feeBps, { type: "u32" }),
      nativeToScVal(saltBuf, { type: "bytes" }),
    ]
  );
  const tampered = await simulateRead(
    proof.actors.merchant,
    contract,
    "verify_split_commitment",
    [
      nativeToScVal(BigInt(proof.route.muxId), { type: "u64" }),
      new Address(proof.actors.primaryRecipient).toScVal(),
      new Address(proof.actors.feeRecipient).toScVal(),
      nativeToScVal(proof.route.feeBps + 1, { type: "u32" }),
      nativeToScVal(saltBuf, { type: "bytes" }),
    ]
  );
  if (!honest || tampered) {
    throw new Error("Poseidon2 split receipt verification failed");
  }
  console.log(`  [OK] On-chain verify_split_commitment: exact=${honest}, +1bps=${tampered}`);
}

main().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
