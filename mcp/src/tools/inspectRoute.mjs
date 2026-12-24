import { StrKey, nativeToScVal } from "@stellar/stellar-sdk";
import { decodeMuxedContract } from "../muxCodec.mjs";
import { formatCheckoutRoute, simulateClearMux } from "../rpcClient.mjs";

export const inspectRouteTool = {
  name: "clearmux_inspect_route",
  description:
    "Looks up a live ClearMux checkout route on Stellar Testnet by Protocol 30 W... muxed contract address or numeric muxId.",
  inputSchema: {
    type: "object",
    properties: {
      query: {
        type: "string",
        description: "Protocol 30 W... muxed contract address or numeric muxId (e.g. '100001')",
      },
    },
    required: ["query"],
  },
  async handler({ query }) {
    const q = String(query).trim();
    if (q.startsWith("W") && StrKey.isValidMuxedContract(q)) {
      const decoded = decodeMuxedContract(q);
      const raw = await simulateClearMux("get_route", [
        nativeToScVal(BigInt(decoded.muxId), { type: "u64" }),
      ]);
      return { decodedMux: decoded, route: formatCheckoutRoute(raw) };
    }
    if (/^\d+$/.test(q)) {
      const raw = await simulateClearMux("get_route", [
        nativeToScVal(BigInt(q), { type: "u64" }),
      ]);
      return { decodedMux: null, route: formatCheckoutRoute(raw) };
    }
    throw new Error("Supply a Protocol 30 W... muxed contract address or numeric muxId");
  },
};
