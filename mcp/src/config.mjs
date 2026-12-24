export const CLEARMUX_CONFIG = {
  network: "Stellar Testnet (Protocol 30 Bell)",
  rpcUrl: process.env.STELLAR_RPC_URL || "https://soroban-testnet.stellar.org",
  contractId:
    process.env.CLEARMUX_CONTRACT_ID ||
    "CDTRVFTFCQ5GOD5JVFTEC3HY2MXJFEBRTUUPDE7AP4ED7UFOTR3YLM7B",
  tokenId:
    process.env.CLEARMUX_TOKEN_ID ||
    "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
  viewerPublicKey:
    process.env.CLEARMUX_VIEWER_PK ||
    "GDXS7VIXDZABVVKRUY5IMMW5XN4P5WDSUG3HVCROGGW635GM5QZKKWIV",
  reflectorFiatOracle: "CCSSOHTBL3LEWUCBBEB5NJFC2OKFRC74OWEIJIZLRJBGAAU4VMU5NV4W",
  reflectorCryptoOracle: "CCYOZJCOPG34LLQQ7N24YXBM7LL62R7ONMZ3G6WZAAYPB5OYKOMJRN63",
};

export const INVOICE_STATUS_NAMES = {
  0: "Unregistered",
  1: "Registered",
  2: "BuyerAttested",
  3: "Financed",
  4: "Settled",
  5: "Cancelled",
};
