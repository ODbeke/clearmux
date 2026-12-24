export interface RouterStats {
  totalOpened: number;
  totalPaid: number;
  totalCancelled: number;
  totalVolumeXlm: string;
}

export interface ProofData {
  network: string;
  rpcUrl: string;
  contractId: string;
  tokenId: string;
  oracleId: string;
  generatedAt: string;
  route: {
    orderLabel: string;
    muxId: number;
    muxedAddress: string;
    amountXlm: string;
    amountStroops: string;
    primaryShareXlm: string;
    feeShareXlm: string;
    feeBps: number;
    liveXlmUsd: string;
    minUsdFloor: string;
    minUsdFloor14Dec: string;
    splitCommitment: string;
    receiptSalt: string;
    contractCustodyXlm: string;
  };
  actors: {
    merchant: string;
    primaryRecipient: string;
    feeRecipient: string;
    payer: string;
  };
  checks: {
    openRoute: {
      verdict: string;
      hash: string;
      ledger: number;
      explorerUrl: string;
    };
    payMuxedOnce: {
      verdict: string;
      hash: string;
      ledger: number;
      explorerUrl: string;
    };
    replaySameMuxedAddress: {
      verdict: string;
      code: string;
    };
    tamperSplitOneBps: {
      verdict: string;
      code: string;
    };
  };
  stats: RouterStats;
}

export interface SerializedRouteRecord {
  muxId: number;
  muxedAddress: string | null;
  merchant: string | null;
  token: string | null;
  expectedAmountXlm: string;
  minUsdFloor: string;
  splitCommitment: string | null;
  statusCode: number;
  status: string;
  createdAt: number;
  expiresAt: number;
  paidAt: number;
  payer: string | null;
}

export interface WalletState {
  connected: boolean;
  publicKey: string | null;
}
