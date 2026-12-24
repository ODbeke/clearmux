import { StrKey, nativeToScVal } from "@stellar/stellar-sdk";
import { decodeMuxedContract } from "../muxCodec.mjs";
import { formatInvoiceRecord, simulateClearMux } from "../rpcClient.mjs";

export const inspectInvoiceTool = {
  name: "clearmux_inspect_invoice",
  description:
    "Looks up a live ClearMux invoice record on Stellar Testnet by Protocol 30 W... muxed contract address, numeric mux_id, or 64-hex Poseidon2 fingerprint.",
  inputSchema: {
    type: "object",
    properties: {
      query: {
        type: "string",
        description: "W... muxed contract address, mux_id (e.g. '100001'), or 0x... fingerprint",
      },
    },
    required: ["query"],
  },
  async handler({ query }) {
    const q = String(query).trim();
    if (q.startsWith("W") && StrKey.isValidMuxedContract(q)) {
      const decoded = decodeMuxedContract(q);
      const raw = await simulateClearMux("get_invoice_by_mux_id", [
        nativeToScVal(BigInt(decoded.muxId), { type: "u64" }),
      ]);
      return { decodedMux: decoded, record: formatInvoiceRecord(raw) };
    }
    if (/^\d+$/.test(q)) {
      const raw = await simulateClearMux("get_invoice_by_mux_id", [
        nativeToScVal(BigInt(q), { type: "u64" }),
      ]);
      return { decodedMux: null, record: formatInvoiceRecord(raw) };
    }
    const clean = q.replace(/^0x/i, "");
    if (/^[0-9a-fA-F]{64}$/.test(clean)) {
      const raw = await simulateClearMux("get_invoice", [
        nativeToScVal(Buffer.from(clean, "hex"), { type: "bytes" }),
      ]);
      return { decodedMux: null, record: formatInvoiceRecord(raw) };
    }
    throw new Error("Unsupported query format: supply W..., numeric mux_id, or 64-hex fingerprint");
  },
};
