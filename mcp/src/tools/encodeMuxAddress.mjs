import { CLEARMUX_CONFIG } from "../config.mjs";
import { encodeMuxedContract } from "../muxCodec.mjs";

export const encodeMuxAddressTool = {
  name: "clearmux_encode_w_address",
  description:
    "Encodes a ClearMux contract C... address and 64-bit repayment mux_id into a Stellar Protocol 30 (CAP-0084) W... muxed contract strkey.",
  inputSchema: {
    type: "object",
    properties: {
      contractId: {
        type: "string",
        description: "Optional base C... contract ID (defaults to deployed ClearMux contract)",
      },
      muxId: { type: "number", description: "64-bit positive repayment mux_id (e.g. 100001)" },
    },
    required: ["muxId"],
  },
  async handler({ contractId, muxId }) {
    const cid = contractId || CLEARMUX_CONFIG.contractId;
    const wAddress = encodeMuxedContract(cid, muxId);
    return {
      contractId: cid,
      muxId: Number(muxId),
      muxedContractAddress: wAddress,
      spec: "CAP-0084 (Protocol 30 Bell)",
    };
  },
};
