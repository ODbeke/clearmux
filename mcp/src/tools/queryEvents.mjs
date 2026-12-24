import { rpc, scValToNative } from "@stellar/stellar-sdk";
import { CLEARMUX_CONFIG } from "../config.mjs";

export const queryEventsTool = {
  name: "clearmux_query_events",
  description:
    "Queries live ClearMux Soroban contract events (InvoiceRegistered, InvoiceAttested, InvoiceFinanced, InvoiceSettled, InvoiceCancelledEvent) directly via Soroban RPC getEvents.",
  inputSchema: {
    type: "object",
    properties: {
      limit: {
        type: "number",
        description: "Maximum events to return (1..50, default 15)",
      },
      lookbackLedgers: {
        type: "number",
        description: "How many recent ledgers to scan (default 5000)",
      },
    },
  },
  async handler({ limit = 15, lookbackLedgers = 5000 } = {}) {
    const server = new rpc.Server(CLEARMUX_CONFIG.rpcUrl);
    const latest = await server.getLatestLedger();
    const startLedger = Math.max(1, latest.sequence - Number(lookbackLedgers));
    const res = await server.getEvents({
      startLedger,
      filters: [{ type: "contract", contractIds: [CLEARMUX_CONFIG.contractId] }],
      limit: Math.min(Math.max(Number(limit) || 15, 1), 50),
    });

    const events = res.events.map((ev) => {
      const topics = ev.topic.map((t) => {
        const v = scValToNative(t);
        return v instanceof Uint8Array || Buffer.isBuffer(v)
          ? `0x${Buffer.from(v).toString("hex")}`
          : String(v);
      });
      const rawVal = scValToNative(ev.value);
      const payload = {};
      if (rawVal && typeof rawVal === "object") {
        for (const [k, v] of Object.entries(rawVal)) {
          payload[k] =
            v instanceof Uint8Array || Buffer.isBuffer(v)
              ? `0x${Buffer.from(v).toString("hex")}`
              : typeof v === "bigint"
                ? v.toString()
                : v;
        }
      }
      return {
        ledger: ev.ledger,
        txHash: ev.txHash,
        eventName: topics[0] || "contract_event",
        fingerprint: topics[1] || null,
        payload,
      };
    });

    return {
      contractId: CLEARMUX_CONFIG.contractId,
      latestLedger: latest.sequence,
      count: events.length,
      events,
    };
  },
};
