import { NextResponse } from "next/server";
import { rpc } from "@stellar/stellar-sdk";
import { CONTRACT_ID, RPC_URL } from "@/lib/stellar";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const server = new rpc.Server(RPC_URL);
    const [health, latest] = await Promise.all([
      server.getHealth(),
      server.getLatestLedger(),
    ]);
    return NextResponse.json({
      status: health.status,
      latestLedger: latest.sequence,
      protocolVersion: latest.protocolVersion ?? 30,
      contractId: CONTRACT_ID,
      rpcUrl: RPC_URL,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
