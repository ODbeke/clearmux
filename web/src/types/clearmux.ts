export interface RegistryStats {
  totalRegistered: number;
  totalAttested: number;
  totalFinanced: number;
  totalSettled: number;
  totalCancelled?: number;
}

export interface TxRef {
  hash: string;
  ledger: number;
  explorerUrl: string;
  muxedContractAddress?: string;
}

export interface ProofData {
  network: string;
  rpcUrl: string;
  contractId: string;
  tokenId: string;
  generatedAt: string;
  invoiceDemo: {
    offChainRef: string;
    buyerEntity: string;
    faceValueXlm: string;
    advanceAXlm: string;
    advanceAStroops?: string;
    feeBpsA: number;
    auditorSaltHex?: string;
    poseidon2Fingerprint: string;
    termsCommitmentA: string;
    repaymentMuxId: number;
    muxedContractAddress: string;
  };
  actors: {
    supplier: string;
    buyer: string;
    lenderA: string;
    lenderB: string;
  };
  transactions: {
    register: TxRef;
    attest: TxRef;
    financeByLenderA: TxRef;
    doubleFinanceBlockedForLenderB: {
      status: string;
      contractError: string;
    };
    settleViaMuxedContract: TxRef;
  };
  registryStats: RegistryStats;
}

export interface SerializedInvoiceRecord {
  fingerprint: string | null;
  supplier: string | null;
  buyer: string | null;
  statusCode: number;
  status: string;
  dueDate: number;
  registeredAt: number;
  attestedAt: number;
  financedAt: number;
  settledAt: number;
  lender: string | null;
  token: string | null;
  termsCommitment: string | null;
  repaymentMuxId: number;
  muxedContractAddress: string | null;
}

export interface InspectResponse {
  contractId: string;
  rpcUrl: string;
  stats: RegistryStats;
  decodedMux: {
    contractId: string;
    muxId: number;
    contractHashHex?: string;
    muxIdHex?: string;
  } | null;
  record: SerializedInvoiceRecord | null;
  error?: string;
}

export interface WalletState {
  connected: boolean;
  publicKey: string | null;
  network: string | null;
  providerName: string | null;
}
