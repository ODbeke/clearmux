import crypto from "node:crypto";
import { nativeToScVal } from "@stellar/stellar-sdk";
import { simulateClearMux } from "../rpcClient.mjs";

export const computeTermsCommitmentTool = {
  name: "clearmux_compute_terms_commitment",
  description:
    "Computes a salted BN254 Poseidon2 commitment over a lender's private advance amount and discount fee (bps).",
  inputSchema: {
    type: "object",
    properties: {
      fingerprintHex: { type: "string", description: "64-hex invoice fingerprint" },
      advanceStroops: { type: "string", description: "Advance amount in stroops" },
      feeBps: { type: "number", description: "Discount fee in basis points (e.g. 500 = 5%)" },
      saltHex: {
        type: "string",
        description: "Optional 64-hex random salt (generated automatically if omitted)",
      },
    },
    required: ["fingerprintHex", "advanceStroops", "feeBps"],
  },
  async handler({ fingerprintHex, advanceStroops, feeBps, saltHex }) {
    const cleanFp = String(fingerprintHex).replace(/^0x/i, "");
    const saltBuf = saltHex
      ? Buffer.from(String(saltHex).replace(/^0x/i, ""), "hex")
      : crypto.randomBytes(32);
    const raw = await simulateClearMux("compute_terms_commitment", [
      nativeToScVal(Buffer.from(cleanFp, "hex"), { type: "bytes" }),
      nativeToScVal(BigInt(advanceStroops), { type: "i128" }),
      nativeToScVal(Number(feeBps), { type: "u32" }),
      nativeToScVal(saltBuf, { type: "bytes" }),
    ]);
    return {
      termsCommitment: `0x${Buffer.from(raw).toString("hex")}`,
      saltHex: `0x${saltBuf.toString("hex")}`,
    };
  },
};
