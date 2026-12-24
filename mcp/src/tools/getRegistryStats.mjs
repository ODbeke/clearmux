import { CLEARMUX_CONFIG } from "../config.mjs";
import { simulateClearMux } from "../rpcClient.mjs";

export const getRegistryStatsTool = {
  name: "clearmux_get_stats",
  description:
    "Fetches live aggregate checkout route metrics from ClearMux on Stellar Testnet (Protocol 30).",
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
        totalOpened: Number(raw.total_opened ?? 0),
        totalPaid: Number(raw.total_paid ?? 0),
        totalCancelled: Number(raw.total_cancelled ?? 0),
        totalVolumeStroops: BigInt(raw.total_volume_stroops ?? 0).toString(),
      },
    };
  },
};
