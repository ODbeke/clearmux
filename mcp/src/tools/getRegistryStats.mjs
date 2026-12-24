import { CLEARMUX_CONFIG } from "../config.mjs";
import { simulateClearMux } from "../rpcClient.mjs";

export const getRegistryStatsTool = {
  name: "clearmux_get_stats",
  description:
    "Fetches live aggregate invoice lifecycle metrics from ClearMux on Stellar Testnet (Protocol 30).",
  inputSchema: {
    type: "object",
    properties: {},
  },
  async handler() {
    const raw = await simulateClearMux("get_stats", []);
    return {
      network: CLEARMUX_CONFIG.network,
      contractId: CLEARMUX_CONFIG.contractId,
      stats: {
        totalRegistered: Number(raw.total_registered ?? 0),
        totalAttested: Number(raw.total_attested ?? 0),
        totalFinanced: Number(raw.total_financed ?? 0),
        totalSettled: Number(raw.total_settled ?? 0),
        totalCancelled: Number(raw.total_cancelled ?? 0),
      },
    };
  },
};
