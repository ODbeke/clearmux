import { NextRequest, NextResponse } from "next/server";
import { StrKey, nativeToScVal } from "@stellar/stellar-sdk";
import {
  CONTRACT_ID,
  RPC_URL,
  decodeMuxedContractAddress,
  serializeRouteRecord,
  simulateContractRead,
} from "@/lib/stellar";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const query = (req.nextUrl.searchParams.get("query") || "").trim();

    const rawStats = await simulateContractRead("get_stats", []);
    const stats = {
      totalOpened: Number(rawStats.total_opened ?? 0),
      totalPaid: Number(rawStats.total_paid ?? 0),
      totalCancelled: Number(rawStats.total_cancelled ?? 0),
      totalVolumeXlm: (
        Number(BigInt(rawStats.total_volume_stroops ?? 0)) / 1e7
      ).toFixed(2),
    };

    if (!query) {
      return NextResponse.json({
        contractId: CONTRACT_ID,
        rpcUrl: RPC_URL,
        stats,
        decodedMux: null,
        route: null,
      });
    }

    let decodedMux: ReturnType<typeof decodeMuxedContractAddress> | null = null;
    let muxId: number;

    if (query.startsWith("W") && StrKey.isValidMuxedContract(query)) {
      decodedMux = decodeMuxedContractAddress(query);
      muxId = decodedMux.muxId;
    } else if (/^\d+$/.test(query)) {
      muxId = Number(query);
    } else {
      return NextResponse.json(
        {
          error:
            "Enter a Protocol 30 W... muxed contract address or a numeric route ID (e.g. 100001).",
        },
        { status: 400 }
      );
    }

    const rawRoute = await simulateContractRead("get_route", [
      nativeToScVal(BigInt(muxId), { type: "u64" }),
    ]);

    return NextResponse.json({
      contractId: CONTRACT_ID,
      rpcUrl: RPC_URL,
      stats,
      decodedMux,
      route: serializeRouteRecord(rawRoute),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
