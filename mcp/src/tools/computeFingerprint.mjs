import crypto from "node:crypto";
import { nativeToScVal } from "@stellar/stellar-sdk";
import { simulateClearMux } from "../rpcClient.mjs";

export const computeFingerprintTool = {
  name: "clearmux_compute_fingerprint",
  description:
    "Computes a Protocol 25 native BN254 Poseidon2 invoice fingerprint on Stellar Testnet from off-chain invoice metadata (never stores metadata on-chain).",
  inputSchema: {
    type: "object",
    properties: {
      invoiceNumber: { type: "string", description: "Off-chain invoice reference ID" },
      buyerEntity: { type: "string", description: "Off-chain buyer legal/entity identifier" },
      faceValueStroops: {
        type: "string",
        description: "Invoice face value in 7-decimal stroops (e.g. '1000000000' for 100.00)",
      },
      dueDateUnix: { type: "number", description: "Invoice maturity UNIX timestamp in seconds" },
    },
    required: ["invoiceNumber", "buyerEntity", "faceValueStroops", "dueDateUnix"],
  },
  async handler({ invoiceNumber, buyerEntity, faceValueStroops, dueDateUnix }) {
    const invHash = crypto.createHash("sha256").update(String(invoiceNumber)).digest();
    const buyerHash = crypto.createHash("sha256").update(String(buyerEntity)).digest();
    const raw = await simulateClearMux("compute_invoice_fingerprint", [
      nativeToScVal(invHash, { type: "bytes" }),
      nativeToScVal(buyerHash, { type: "bytes" }),
      nativeToScVal(BigInt(faceValueStroops), { type: "i128" }),
      nativeToScVal(BigInt(Math.trunc(dueDateUnix)), { type: "u64" }),
    ]);
    return {
      fingerprint: `0x${Buffer.from(raw).toString("hex")}`,
      primitive: "Protocol 25 CAP-0075 BN254 poseidon2_permutation",
      storedOnChain: false,
    };
  },
};
