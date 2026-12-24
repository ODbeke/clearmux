import { nativeToScVal } from "@stellar/stellar-sdk";
import { INVOICE_STATUS_NAMES } from "../config.mjs";
import { simulateClearMux } from "../rpcClient.mjs";

export const checkUniquenessTool = {
  name: "clearmux_check_uniqueness",
  description:
    "Pre-flight check for AI factoring/credit agents: queries Stellar Protocol 30 to verify whether an invoice fingerprint has already been financed without revealing competing lender terms.",
  inputSchema: {
    type: "object",
    properties: {
      fingerprintHex: {
        type: "string",
        description: "32-byte BN254 Poseidon2 invoice fingerprint (hex, with or without 0x prefix)",
      },
    },
    required: ["fingerprintHex"],
  },
  async handler({ fingerprintHex }) {
    const clean = String(fingerprintHex).replace(/^0x/i, "");
    if (!/^[0-9a-fA-F]{64}$/.test(clean)) {
      throw new Error("fingerprintHex must be 64 hex characters");
    }
    const code = Number(
      await simulateClearMux("check_status", [
        nativeToScVal(Buffer.from(clean, "hex"), { type: "bytes" }),
      ])
    );
    const status = INVOICE_STATUS_NAMES[code] || `Unknown(${code})`;
    return {
      fingerprint: `0x${clean.toLowerCase()}`,
      statusCode: code,
      status,
      eligibleToFinance: code === 2,
      alreadyFinancedOrSettled: code === 3 || code === 4,
    };
  },
};
