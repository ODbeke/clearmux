import { nativeToScVal } from "@stellar/stellar-sdk";
import { simulateClearMux } from "../rpcClient.mjs";

export const verifyTermsAuditTool = {
  name: "clearmux_verify_terms_audit",
  description:
    "Selective auditor disclosure check: verifies on-chain whether disclosed (advanceStroops, feeBps, saltHex) matches the winning lender's committed Poseidon2 digest.",
  inputSchema: {
    type: "object",
    properties: {
      fingerprintHex: { type: "string" },
      advanceStroops: { type: "string" },
      feeBps: { type: "number" },
      saltHex: { type: "string" },
    },
    required: ["fingerprintHex", "advanceStroops", "feeBps", "saltHex"],
  },
  async handler({ fingerprintHex, advanceStroops, feeBps, saltHex }) {
    const fp = Buffer.from(String(fingerprintHex).replace(/^0x/i, ""), "hex");
    const salt = Buffer.from(String(saltHex).replace(/^0x/i, ""), "hex");
    const verified = Boolean(
      await simulateClearMux("verify_terms_commitment", [
        nativeToScVal(fp, { type: "bytes" }),
        nativeToScVal(BigInt(advanceStroops), { type: "i128" }),
        nativeToScVal(Number(feeBps), { type: "u32" }),
        nativeToScVal(salt, { type: "bytes" }),
      ])
    );
    return {
      verified,
      fingerprint: `0x${fp.toString("hex")}`,
    };
  },
};
