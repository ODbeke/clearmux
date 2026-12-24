import {
  Address,
  Contract,
  Keypair,
  Networks,
  StrKey,
  TransactionBuilder,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";

export const RPC_URL =
  process.env.STELLAR_RPC_URL || "https://soroban-testnet.stellar.org";
export const CONTRACT_ID =
  process.env.CLEARMUX_CONTRACT_ID ||
  "CDTRVFTFCQ5GOD5JVFTEC3HY2MXJFEBRTUUPDE7AP4ED7UFOTR3YLM7B";
export const TOKEN_ID =
  process.env.CLEARMUX_TOKEN_ID ||
  "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
export const VIEWER_PUBLIC_KEY =
  "GDXS7VIXDZABVVKRUY5IMMW5XN4P5WDSUG3HVCROGGW635GM5QZKKWIV";

export const REFLECTOR_FIAT_ORACLE =
  "CCSSOHTBL3LEWUCBBEB5NJFC2OKFRC74OWEIJIZLRJBGAAU4VMU5NV4W";
export const REFLECTOR_CRYPTO_ORACLE =
  "CCYOZJCOPG34LLQQ7N24YXBM7LL62R7ONMZ3G6WZAAYPB5OYKOMJRN63";

export const STATUS_LABELS: Record<number, string> = {
  0: "Unregistered",
  1: "Registered",
  2: "BuyerAttested",
  3: "Financed",
  4: "Settled",
  5: "Cancelled",
};

export function encodeMuxedContractAddress(
  contractId: string,
  muxId: number | bigint
): string {
  const raw = StrKey.decodeContract(contractId);
  const idBuf = Buffer.alloc(8);
  idBuf.writeBigUInt64BE(BigInt(muxId));
  return StrKey.encodeMuxedContract(Buffer.concat([Buffer.from(raw), idBuf]));
}

export function decodeMuxedContractAddress(wAddress: string): {
  contractId: string;
  muxId: number;
  contractHashHex: string;
  muxIdHex: string;
} {
  if (!StrKey.isValidMuxedContract(wAddress)) {
    throw new Error("Not a valid Protocol 30 W... muxed contract address");
  }
  const decoded = Buffer.from(StrKey.decodeMuxedContract(wAddress));
  const contractId = StrKey.encodeContract(decoded.subarray(0, 32));
  const muxId = Number(decoded.readBigUInt64BE(32));
  return {
    contractId,
    muxId,
    contractHashHex: decoded.subarray(0, 32).toString("hex"),
    muxIdHex: decoded.subarray(32, 40).toString("hex"),
  };
}

export async function simulateContractRead(
  method: string,
  args: ReturnType<Address["toScVal"]>[]
) {
  const server = new rpc.Server(RPC_URL);
  const contract = new Contract(CONTRACT_ID);
  const account = await server.getAccount(VIEWER_PUBLIC_KEY);
  const tx = new TransactionBuilder(account, {
    fee: "100000",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(contract.call(method, ...args))
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) {
    throw new Error(sim.error);
  }
  if (!sim.result) {
    throw new Error("Simulation returned no result");
  }
  return scValToNative(sim.result.retval);
}

export function serializeInvoiceRecord(rec: Record<string, unknown> | null) {
  if (!rec) return null;
  const muxId = Number(rec.repayment_mux_id ?? 0);
  const fpHex = rec.fingerprint
    ? `0x${Buffer.from(rec.fingerprint as Uint8Array).toString("hex")}`
    : null;
  const termsHex = rec.terms_commitment
    ? `0x${Buffer.from(rec.terms_commitment as Uint8Array).toString("hex")}`
    : null;
  const statusCode = Number(rec.status ?? 0);

  return {
    fingerprint: fpHex,
    supplier: rec.supplier ? String(rec.supplier) : null,
    buyer: rec.buyer ? String(rec.buyer) : null,
    statusCode,
    status: STATUS_LABELS[statusCode] || `Unknown(${statusCode})`,
    dueDate: Number(rec.due_date ?? 0),
    registeredAt: Number(rec.registered_at ?? 0),
    attestedAt: Number(rec.attested_at ?? 0),
    financedAt: Number(rec.financed_at ?? 0),
    settledAt: Number(rec.settled_at ?? 0),
    lender: rec.lender ? String(rec.lender) : null,
    token: rec.token ? String(rec.token) : null,
    termsCommitment: termsHex,
    repaymentMuxId: muxId,
    muxedContractAddress:
      muxId > 0 ? encodeMuxedContractAddress(CONTRACT_ID, muxId) : null,
  };
}

export async function fundEphemeralTestnetAccount(kp: Keypair) {
  const res = await fetch(
    `https://friendbot.stellar.org?addr=${encodeURIComponent(kp.publicKey())}`
  );
  if (!res.ok) {
    throw new Error(`Friendbot failed (${res.status}) for ${kp.publicKey()}`);
  }
  await res.json();
}
