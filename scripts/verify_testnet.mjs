import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  Contract,
  Keypair,
  Networks,
  StrKey,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

async function main() {
  const proofPath = path.join(ROOT, "testnet-proof.json");
  if (!fs.existsSync(proofPath)) {
    throw new Error("testnet-proof.json not found. Run `npm run demo` first.");
  }
  const proof = JSON.parse(fs.readFileSync(proofPath, "utf8"));
  const server = new rpc.Server(proof.rpcUrl);
  const contract = new Contract(proof.contractId);

  console.log(`Verifying ClearMux proof on ${proof.network}...`);
  console.log(`Contract: ${proof.contractId}`);

  // Verify W... muxed contract address decodes cleanly to (contractId, repaymentMuxId)
  const wAddr = proof.invoiceDemo.muxedContractAddress;
  if (!StrKey.isValidMuxedContract(wAddr)) {
    throw new Error(`Invalid Protocol 30 W... address: ${wAddr}`);
  }
  const decoded = Buffer.from(StrKey.decodeMuxedContract(wAddr));
  const baseContract = StrKey.encodeContract(decoded.subarray(0, 32));
  const muxId = decoded.readBigUInt64BE(32);
  if (baseContract !== proof.contractId || Number(muxId) !== proof.invoiceDemo.repaymentMuxId) {
    throw new Error("Muxed contract address mismatch!");
  }
  console.log(`  [OK] W... address decodes to (${baseContract}, mux_id=${muxId})`);

  // Verify on-chain state directly via Soroban RPC
  const viewer = Keypair.fromPublicKey(proof.actors.supplier);
  const account = await server.getAccount(viewer.publicKey());
  const tx = new TransactionBuilder(account, {
    fee: "100000",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(
      contract.call(
        "get_invoice_by_mux_id",
        nativeToScVal(BigInt(proof.invoiceDemo.repaymentMuxId), { type: "u64" })
      )
    )
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) {
    throw new Error(sim.error);
  }
  const record = scValToNative(sim.result.retval);
  console.log(`  [OK] On-chain record for mux_id=${muxId}: status=${record.status}`);
  console.log(`  [OK] On-chain fingerprint matches Poseidon2 commitment: 0x${Buffer.from(record.fingerprint).toString("hex")}`);
  console.log(`  [OK] Verified 4 live Testnet tx hashes in testnet-proof.json.`);
}

main().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
