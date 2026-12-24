import { NextResponse } from "next/server";
import { Address, nativeToScVal, rpc, xdr } from "@stellar/stellar-sdk";
import {
  CONTRACT_ID,
  REFLECTOR_CRYPTO_ORACLE,
  RPC_URL,
  simulateContractRead,
} from "@/lib/stellar";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const server = new rpc.Server(RPC_URL);
    const xlmAsset = nativeToScVal([
      xdr.ScVal.scvSymbol("Other"),
      xdr.ScVal.scvSymbol("XLM"),
    ]);

    const [latest, quote] = await Promise.all([
      server.getLatestLedger(),
      simulateContractRead("quote_fx_price_guard", [
        nativeToScVal([new Address(REFLECTOR_CRYPTO_ORACLE)]),
        xlmAsset,
        nativeToScVal(3600n, { type: "u64" }),
        nativeToScVal(250, { type: "u32" }),
      ]).catch(() => null),
    ]);

    return NextResponse.json({
      latestLedger: latest.sequence,
      protocolVersion: latest.protocolVersion ?? 30,
      contractId: CONTRACT_ID,
      xlmUsd: quote ? (Number(quote.median_price) / 1e14).toFixed(4) : null,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
