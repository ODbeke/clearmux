import { NextRequest, NextResponse } from "next/server";
import { rpc, scValToNative } from "@stellar/stellar-sdk";
import { CONTRACT_ID, RPC_URL } from "@/lib/stellar";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const limit = Math.min(
      Math.max(Number(req.nextUrl.searchParams.get("limit") || 12), 1),
      40
    );
    const server = new rpc.Server(RPC_URL);
    const latest = await server.getLatestLedger();
    const startLedger = Math.max(1, latest.sequence - 5000);

    const res = await server.getEvents({
      startLedger,
      filters: [{ type: "contract", contractIds: [CONTRACT_ID] }],
      limit,
    });

    const events = res.events
      .map((ev) => {
        const topics = ev.topic.map((t) => {
          const v = scValToNative(t);
          return v instanceof Uint8Array
            ? `0x${Buffer.from(v).toString("hex")}`
            : String(v);
        });
        const rawVal = scValToNative(ev.value);
        const payload: Record<string, unknown> = {};
        if (rawVal && typeof rawVal === "object") {
          for (const [k, v] of Object.entries(rawVal)) {
            payload[k] =
              v instanceof Uint8Array
                ? `0x${Buffer.from(v).toString("hex")}`
                : typeof v === "bigint"
                  ? v.toString()
                  : v;
          }
        }
        return {
          ledger: ev.ledger,
          txHash: ev.txHash,
          explorerUrl: `https://stellar.expert/explorer/testnet/tx/${ev.txHash}`,
          eventName: topics[0] || "contract_event",
          fingerprint: topics[1] || null,
          payload,
        };
      })
      .reverse();

    return NextResponse.json({
      contractId: CONTRACT_ID,
      latestLedger: latest.sequence,
      events,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
