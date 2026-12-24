import { NextRequest, NextResponse } from "next/server";
import { StrKey, nativeToScVal } from "@stellar/stellar-sdk";
import {
  CONTRACT_ID,
  RPC_URL,
  decodeMuxedContractAddress,
  serializeInvoiceRecord,
  simulateContractRead,
} from "@/lib/stellar";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const query = (req.nextUrl.searchParams.get("query") || "").trim();

    const rawStats = await simulateContractRead("get_stats", []);
    const stats = {
      totalRegistered: Number(rawStats.total_registered ?? 0),
      totalAttested: Number(rawStats.total_attested ?? 0),
      totalFinanced: Number(rawStats.total_financed ?? 0),
      totalSettled: Number(rawStats.total_settled ?? 0),
      totalCancelled: Number(rawStats.total_cancelled ?? 0),
    };

    if (!query) {
      return NextResponse.json({
        contractId: CONTRACT_ID,
        rpcUrl: RPC_URL,
        stats,
        record: null,
        decodedMux: null,
      });
    }

    let record = null;
    let decodedMux: ReturnType<typeof decodeMuxedContractAddress> | null = null;

    if (query.startsWith("W") && StrKey.isValidMuxedContract(query)) {
      decodedMux = decodeMuxedContractAddress(query);
      const raw = await simulateContractRead("get_invoice_by_mux_id", [
        nativeToScVal(BigInt(decodedMux.muxId), { type: "u64" }),
      ]);
      record = serializeInvoiceRecord(raw);
    } else if (/^\d+$/.test(query)) {
      const muxId = Number(query);
      const raw = await simulateContractRead("get_invoice_by_mux_id", [
        nativeToScVal(BigInt(muxId), { type: "u64" }),
      ]);
      record = serializeInvoiceRecord(raw);
    } else {
      const cleanHex = query.startsWith("0x") ? query.slice(2) : query;
      if (/^[0-9a-fA-F]{64}$/.test(cleanHex)) {
        const raw = await simulateContractRead("get_invoice", [
          nativeToScVal(Buffer.from(cleanHex, "hex"), { type: "bytes" }),
        ]);
        record = serializeInvoiceRecord(raw);
      } else {
        return NextResponse.json(
          {
            error:
              "Enter a Protocol 30 W... muxed contract address, a numeric mux_id (e.g. 100001), or a 64-char Poseidon2 hex fingerprint.",
          },
          { status: 400 }
        );
      }
    }

    return NextResponse.json({
      contractId: CONTRACT_ID,
      rpcUrl: RPC_URL,
      stats,
      decodedMux,
      record,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
