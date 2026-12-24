export const CLEARMUX_CONFIG = {
  network: "Stellar Testnet (Protocol 30 Bell)",
  rpcUrl: process.env.STELLAR_RPC_URL || "https://soroban-testnet.stellar.org",
  contractId:
    process.env.CLEARMUX_CONTRACT_ID ||
    "CC44DRYFXTYANS7GVJFRWF6RL5X6TKDAIS5RTN2A45R7Y4FGQS27IGY5",
  tokenId:
    process.env.CLEARMUX_TOKEN_ID ||
    "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
  viewerPublicKey:
    process.env.CLEARMUX_VIEWER_PK ||
    "GDXS7VIXDZABVVKRUY5IMMW5XN4P5WDSUG3HVCROGGW635GM5QZKKWIV",
};

export const INVOICE_STATUS_NAMES = {
  0: "Unregistered",
  1: "Registered",
  2: "BuyerAttested",
  3: "Financed",
  4: "Settled",
  5: "Cancelled",
};
