import { Address, nativeToScVal } from "@stellar/stellar-sdk";
import { simulateClearMux } from "../rpcClient.mjs";

export const verifySplitReceiptTool = {
  name: "clearmux_verify_split_receipt",
  description:
    "Verifies on-chain whether disclosed (primaryRecipient, feeRecipient, feeBps, saltHex) matches the Poseidon2 split commitment bound to a checkout route muxId.",
  inputSchema: {
    type: "object",
    properties: {
      muxId: { type: "number" },
      primaryRecipient: { type: "string" },
      feeRecipient: { type: "string" },
      feeBps: { type: "number" },
      saltHex: { type: "string" },
    },
    required: ["muxId", "primaryRecipient", "feeRecipient", "feeBps", "saltHex"],
  },
  async handler({ muxId, primaryRecipient, feeRecipient, feeBps, saltHex }) {
    const salt = Buffer.from(String(saltHex).replace(/^0x/i, ""), "hex");
    if (salt.length !== 32) {
      throw new Error("saltHex must be 64 hex characters");
    }
    const verified = Boolean(
      await simulateClearMux("verify_split_commitment", [
        nativeToScVal(BigInt(muxId), { type: "u64" }),
        new Address(primaryRecipient).toScVal(),
        new Address(feeRecipient).toScVal(),
        nativeToScVal(Number(feeBps), { type: "u32" }),
        nativeToScVal(salt, { type: "bytes" }),
      ])
    );
    return { muxId: Number(muxId), verified };
  },
};
