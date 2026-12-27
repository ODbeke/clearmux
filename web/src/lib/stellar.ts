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
  "CBW4RDZVMWM4GXWFXNT7UVZNRS2LZMZCQSC7WOOBFZL76CYGWNHG3JYD";
export const TOKEN_ID =
  process.env.CLEARMUX_TOKEN_ID ||
  "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
export const VIEWER_PUBLIC_KEY =
  process.env.CLEARMUX_VIEWER_PK ||
  "GDXS7VIXDZABVVKRUY5IMMW5XN4P5WDSUG3HVCROGGW635GM5QZKKWIV";

export const REFLECTOR_FIAT_ORACLE =
  "CCSSOHTBL3LEWUCBBEB5NJFC2OKFRC74OWEIJIZLRJBGAAU4VMU5NV4W";
export const REFLECTOR_CRYPTO_ORACLE =
  "CCYOZJCOPG34LLQQ7N24YXBM7LL62R7ONMZ3G6WZAAYPB5OYKOMJRN63";

export const ROUTE_STATUS_LABELS: Record<number, string> = {
  0: "Unopened",
  1: "Open",
  2: "Paid",
  3: "Cancelled",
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
  return {
    contractId: StrKey.encodeContract(decoded.subarray(0, 32)),
    muxId: Number(decoded.readBigUInt64BE(32)),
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

export function serializeRouteRecord(rec: Record<string, unknown> | null) {
  if (!rec) return null;
  const muxId = Number(rec.mux_id ?? 0);
  const statusCode = Number(rec.status ?? 0);
  const expectedStroops = BigInt((rec.expected_amount as bigint | number) ?? 0);
  const floor14 = BigInt((rec.min_usd_price_14dec as bigint | number) ?? 0);

  return {
    muxId,
    muxedAddress:
      muxId > 0 ? encodeMuxedContractAddress(CONTRACT_ID, muxId) : null,
    merchant: rec.merchant ? String(rec.merchant) : null,
    token: rec.token ? String(rec.token) : null,
    expectedAmountXlm: (Number(expectedStroops) / 1e7).toFixed(2),
    minUsdFloor: (Number(floor14) / 1e14).toFixed(6),
    splitCommitment: rec.split_commitment
      ? `0x${Buffer.from(rec.split_commitment as Uint8Array).toString("hex")}`
      : null,
    statusCode,
    status: ROUTE_STATUS_LABELS[statusCode] || `Unknown(${statusCode})`,
    createdAt: Number(rec.created_at ?? 0),
    expiresAt: Number(rec.expires_at ?? 0),
    paidAt: Number(rec.paid_at ?? 0),
    payer: rec.payer ? String(rec.payer) : null,
  };
}

export async function fundPublicKeyOnTestnet(pk: string) {
  const urls = [
    `https://horizon-testnet.stellar.org/friendbot?addr=${encodeURIComponent(pk)}`,
    `https://friendbot.stellar.org?addr=${encodeURIComponent(pk)}`,
  ];
  let lastErr: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    for (const url of urls) {
      try {
        const res = await fetch(url);
        if (res.ok) {
          await res.json();
          return;
        }
        lastErr = new Error(`HTTP ${res.status}`);
      } catch (e) {
        lastErr = e;
      }
    }
    await new Promise((r) => setTimeout(r, 600 * attempt));
  }
  throw new Error(`Friendbot failed for ${pk}: ${String(lastErr)}`);
}

export async function fundEphemeralTestnetAccount(kp: Keypair) {
  return fundPublicKeyOnTestnet(kp.publicKey());
}
