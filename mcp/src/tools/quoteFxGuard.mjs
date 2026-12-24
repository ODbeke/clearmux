import { Address, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { CLEARMUX_CONFIG } from "../config.mjs";
import { simulateClearMux } from "../rpcClient.mjs";

export const quoteFxGuardTool = {
  name: "clearmux_quote_fx_guard",
  description:
    "Calls ClearMux's on-chain SEP-40 / Reflector FX Price & Staleness Guard on Stellar Testnet to value non-USD receivables (EUR, GBP, XLM, BTC) with staleness and spread enforcement.",
  inputSchema: {
    type: "object",
    properties: {
      symbol: {
        type: "string",
        description: "Ticker symbol (e.g. 'EUR', 'GBP', 'XLM', 'BTC')",
      },
      feedType: {
        type: "string",
        enum: ["fiat", "crypto"],
        description: "Reflector Testnet feed category ('fiat' for EUR/GBP, 'crypto' for XLM/BTC)",
      },
      maxStalenessSecs: {
        type: "number",
        description: "Maximum acceptable feed age in seconds (default 3600)",
      },
      maxDeviationBps: {
        type: "number",
        description: "Maximum acceptable cross-oracle spread in bps (default 250)",
      },
    },
    required: ["symbol"],
  },
  async handler({
    symbol = "EUR",
    feedType,
    maxStalenessSecs = 3600,
    maxDeviationBps = 250,
  }) {
    const upper = String(symbol).toUpperCase().trim();
    const resolvedType =
      feedType || (["XLM", "BTC", "ETH", "SOL"].includes(upper) ? "crypto" : "fiat");
    const oracleId =
      resolvedType === "crypto"
        ? CLEARMUX_CONFIG.reflectorCryptoOracle
        : CLEARMUX_CONFIG.reflectorFiatOracle;

    const sep40Asset = nativeToScVal([
      xdr.ScVal.scvSymbol("Other"),
      xdr.ScVal.scvSymbol(upper),
    ]);

    const quote = await simulateClearMux("quote_fx_price_guard", [
      nativeToScVal([new Address(oracleId)]),
      sep40Asset,
      nativeToScVal(BigInt(maxStalenessSecs), { type: "u64" }),
      nativeToScVal(Number(maxDeviationBps), { type: "u32" }),
    ]);

    return {
      symbol: upper,
      feedType: resolvedType,
      oracleContractId: oracleId,
      medianPriceUsd: (Number(quote.median_price) / 1e14).toFixed(6),
      rawMedian14Dec: quote.median_price.toString(),
      spreadBps: Number(quote.spread_bps),
      oldestTimestamp: Number(quote.oldest_timestamp),
      sourcesChecked: Number(quote.sources_checked),
    };
  },
};
