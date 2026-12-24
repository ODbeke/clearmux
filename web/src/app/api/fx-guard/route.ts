import { NextRequest, NextResponse } from "next/server";
import { Address, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import {
  REFLECTOR_CRYPTO_ORACLE,
  REFLECTOR_FIAT_ORACLE,
  simulateContractRead,
} from "@/lib/stellar";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const symbol = (req.nextUrl.searchParams.get("symbol") || "EUR")
      .toUpperCase()
      .trim();
    const isCrypto = ["XLM", "BTC", "ETH", "SOL"].includes(symbol);
    const oracleId = isCrypto ? REFLECTOR_CRYPTO_ORACLE : REFLECTOR_FIAT_ORACLE;

    const sep40Asset = nativeToScVal([
      xdr.ScVal.scvSymbol("Other"),
      xdr.ScVal.scvSymbol(symbol),
    ]);

    const quote = await simulateContractRead("quote_fx_price_guard", [
      nativeToScVal([new Address(oracleId)]),
      sep40Asset,
      nativeToScVal(3600n, { type: "u64" }),
      nativeToScVal(250, { type: "u32" }),
    ]);

    return NextResponse.json({
      symbol,
      feedCategory: isCrypto ? "Reflector Crypto SEP-40" : "Reflector Fiat SEP-40",
      oracleContractId: oracleId,
      medianPriceUsd: (Number(quote.median_price) / 1e14).toFixed(6),
      spreadBps: Number(quote.spread_bps),
      oldestTimestamp: Number(quote.oldest_timestamp),
      sourcesChecked: Number(quote.sources_checked),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
