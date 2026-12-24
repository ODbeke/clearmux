import { Address } from "@stellar/stellar-sdk";
import { decodeMuxedContract } from "../muxCodec.mjs";
import { simulateClearMux } from "../rpcClient.mjs";

export const decodeMuxAddressTool = {
  name: "clearmux_decode_w_address",
  description:
    "Decodes a Stellar Protocol 30 W... muxed contract address into its base C... contract and 64-bit mux_id, and optionally validates it on-chain via verify_mux_target.",
  inputSchema: {
    type: "object",
    properties: {
      wAddress: { type: "string", description: "Protocol 30 W... muxed contract address" },
      verifyOnChain: {
        type: "boolean",
        description: "If true, also calls ClearMux verify_mux_target via Soroban RPC",
      },
    },
    required: ["wAddress"],
  },
  async handler({ wAddress, verifyOnChain = false }) {
    const decoded = decodeMuxedContract(wAddress);
    let onChainVerified = null;
    if (verifyOnChain) {
      const res = await simulateClearMux("verify_mux_target", [
        Address.fromString(wAddress).toScVal(),
      ]);
      onChainVerified = {
        baseContract: String(res.base_contract),
        muxId: Number(res.mux_id),
      };
    }
    return { ...decoded, onChainVerified };
  },
};
