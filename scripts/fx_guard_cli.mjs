import { Address, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import {
  REFLECTOR_CRYPTO_ORACLE,
  REFLECTOR_FIAT_ORACLE,
  VIEWER_PUBLIC_KEY,
} from "./lib/constants.mjs";
import { clearMuxContract, simulateRead } from "./lib/soroban.mjs";

async function queryAsset(label, oracleId, symbol) {
  const sep40Asset = nativeToScVal([
    xdr.ScVal.scvSymbol("Other"),
    xdr.ScVal.scvSymbol(symbol),
  ]);
  const oraclesVec = nativeToScVal([new Address(oracleId)]);
  const quote = await simulateRead(
    VIEWER_PUBLIC_KEY,
    clearMuxContract,
    "quote_fx_price_guard",
    [
      oraclesVec,
      sep40Asset,
      nativeToScVal(3600n, { type: "u64" }), // max 1h staleness
      nativeToScVal(250, { type: "u32" }), // max 2.5% spread
    ]
  );

  const priceUsd = Number(quote.median_price) / 1e14;
  console.log(`  [${label}] ${symbol}/USD = $${priceUsd.toFixed(6)} (sources=${quote.sources_checked}, spread=${quote.spread_bps} bps, ts=${quote.oldest_timestamp})`);
}

async function main() {
  console.log("ClearMux On-Chain SEP-40 / Reflector FX Price & Staleness Guard (Live Testnet)");
  await queryAsset("Reflector Fiat  ", REFLECTOR_FIAT_ORACLE, "EUR");
  await queryAsset("Reflector Crypto", REFLECTOR_CRYPTO_ORACLE, "XLM");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
