import crypto from "node:crypto";
import { Address, nativeToScVal } from "@stellar/stellar-sdk";
import { simulateClearMux } from "../rpcClient.mjs";

export const computeSplitCommitmentTool = {
  name: "clearmux_compute_split_commitment",
  description:
    "Computes a Protocol 25 BN254 Poseidon2 commitment over (primaryRecipient, feeRecipient, feeBps, salt) so recipient wallets and platform take-rate stay private on-chain.",
  inputSchema: {
    type: "object",
    properties: {
      primaryRecipient: { type: "string", description: "Primary Stellar G... or C... address" },
      feeRecipient: { type: "string", description: "Platform fee Stellar G... or C... address" },
      feeBps: { type: "number", description: "Fee share in basis points (0..10000)" },
      saltHex: { type: "string", description: "Optional 64-hex random salt" },
    },
    required: ["primaryRecipient", "feeRecipient", "feeBps"],
  },
  async handler({ primaryRecipient, feeRecipient, feeBps, saltHex }) {
    const saltBuf = saltHex
      ? Buffer.from(String(saltHex).replace(/^0x/i, ""), "hex")
      : crypto.randomBytes(32);
    const raw = await simulateClearMux("compute_split_commitment", [
      new Address(primaryRecipient).toScVal(),
      new Address(feeRecipient).toScVal(),
      nativeToScVal(Number(feeBps), { type: "u32" }),
      nativeToScVal(saltBuf, { type: "bytes" }),
    ]);
    return {
      splitCommitment: `0x${Buffer.from(raw).toString("hex")}`,
      saltHex: `0x${saltBuf.toString("hex")}`,
    };
  },
};
