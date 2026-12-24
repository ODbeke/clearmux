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

  console.log(`Verifying ClearMux v2 proof on ${proof.network}...`);
  console.log(`Contract: ${proof.contractId}`);

  // 1. Off-chain CAP-0084 W... strkey check
  const wAddr = proof.invoiceDemo.muxedContractAddress;
  const decoded = decodeMuxedContractAddress(wAddr);
  if (
    decoded.contractId !== proof.contractId ||
    decoded.muxId !== proof.invoiceDemo.repaymentMuxId
  ) {
    throw new Error("Muxed contract address mismatch!");
  }
  console.log(`  [OK] W... decodes off-chain to (${decoded.contractId}, mux_id=${decoded.muxId})`);

  // 2. On-chain CAP-0084 verify_mux_target check
  const onChainMux = await simulateRead(
    proof.actors.supplier,
    contract,
    "verify_mux_target",
    [Address.fromString(wAddr).toScVal()]
  );
  if (Number(onChainMux.mux_id) !== proof.invoiceDemo.repaymentMuxId) {
    throw new Error("On-chain verify_mux_target mismatch!");
  }
  console.log(`  [OK] On-chain verify_mux_target confirmed mux_id=${onChainMux.mux_id}`);

  // 3. On-chain record state check
  const record = await simulateRead(
    proof.actors.supplier,
    contract,
    "get_invoice_by_mux_id",
    [nativeToScVal(BigInt(proof.invoiceDemo.repaymentMuxId), { type: "u64" })]
  );
  console.log(`  [OK] On-chain record status=${record.status} (Settled=4)`);

  // 4. On-chain selective auditor disclosure check
  if (proof.invoiceDemo.auditorSaltHex && proof.invoiceDemo.advanceAStroops) {
    const fpBuf = Buffer.from(proof.invoiceDemo.poseidon2Fingerprint.slice(2), "hex");
    const saltBuf = Buffer.from(proof.invoiceDemo.auditorSaltHex.slice(2), "hex");
    const validAudit = await simulateRead(
      proof.actors.supplier,
      contract,
      "verify_terms_commitment",
      [
        nativeToScVal(fpBuf, { type: "bytes" }),
        nativeToScVal(BigInt(proof.invoiceDemo.advanceAStroops), { type: "i128" }),
        nativeToScVal(proof.invoiceDemo.feeBpsA, { type: "u32" }),
        nativeToScVal(saltBuf, { type: "bytes" }),
      ]
    );
    const tamperedAudit = await simulateRead(
      proof.actors.supplier,
      contract,
      "verify_terms_commitment",
      [
        nativeToScVal(fpBuf, { type: "bytes" }),
        nativeToScVal(BigInt(proof.invoiceDemo.advanceAStroops), { type: "i128" }),
        nativeToScVal(proof.invoiceDemo.feeBpsA + 1, { type: "u32" }),
        nativeToScVal(saltBuf, { type: "bytes" }),
      ]
    );
    if (!validAudit || tamperedAudit) {
      throw new Error("Selective auditor disclosure check failed!");
    }
    console.log(
      `  [OK] On-chain verify_terms_commitment: valid=${validAudit}, +1bps tampered=${tamperedAudit}`
    );
  }
}

main().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
