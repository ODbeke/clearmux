import {
  Contract,
  Networks,
  TransactionBuilder,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";
import { CLEARMUX_CONFIG, ROUTE_STATUS_NAMES } from "./config.mjs";
import { encodeMuxedContract } from "./muxCodec.mjs";

export async function simulateClearMux(method, args = []) {
  const server = new rpc.Server(CLEARMUX_CONFIG.rpcUrl);
  const contract = new Contract(CLEARMUX_CONFIG.contractId);
  const account = await server.getAccount(CLEARMUX_CONFIG.viewerPublicKey);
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
  return scValToNative(sim.result.retval);
}

export function formatCheckoutRoute(rec) {
  if (!rec) return null;
  const statusCode = Number(rec.status ?? 0);
  const muxId = Number(rec.mux_id ?? 0);
  return {
    muxId,
    muxedAddress:
      muxId > 0 ? encodeMuxedContract(CLEARMUX_CONFIG.contractId, muxId) : null,
    merchant: rec.merchant ? String(rec.merchant) : null,
    token: rec.token ? String(rec.token) : null,
    expectedAmountStroops: BigInt(rec.expected_amount ?? 0).toString(),
    minUsdPrice14Dec: BigInt(rec.min_usd_price_14dec ?? 0).toString(),
    splitCommitment: rec.split_commitment
      ? `0x${Buffer.from(rec.split_commitment).toString("hex")}`
      : null,
    statusCode,
    status: ROUTE_STATUS_NAMES[statusCode] || `Unknown(${statusCode})`,
    createdAt: Number(rec.created_at ?? 0),
    expiresAt: Number(rec.expires_at ?? 0),
    paidAt: Number(rec.paid_at ?? 0),
    payer: rec.payer ? String(rec.payer) : null,
  };
}
