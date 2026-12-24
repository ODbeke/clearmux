import {
  Contract,
  Networks,
  TransactionBuilder,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";
import { CLEARMUX_CONFIG, INVOICE_STATUS_NAMES } from "./config.mjs";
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

export function formatInvoiceRecord(rec) {
  if (!rec) return null;
  const statusCode = Number(rec.status ?? 0);
  const muxId = Number(rec.repayment_mux_id ?? 0);
  return {
    fingerprint: rec.fingerprint
      ? `0x${Buffer.from(rec.fingerprint).toString("hex")}`
      : null,
    supplier: rec.supplier ? String(rec.supplier) : null,
    buyer: rec.buyer ? String(rec.buyer) : null,
    statusCode,
    status: INVOICE_STATUS_NAMES[statusCode] || `Unknown(${statusCode})`,
    dueDate: Number(rec.due_date ?? 0),
    registeredAt: Number(rec.registered_at ?? 0),
    attestedAt: Number(rec.attested_at ?? 0),
    financedAt: Number(rec.financed_at ?? 0),
    settledAt: Number(rec.settled_at ?? 0),
    lender: rec.lender ? String(rec.lender) : null,
    token: rec.token ? String(rec.token) : null,
    termsCommitment: rec.terms_commitment
      ? `0x${Buffer.from(rec.terms_commitment).toString("hex")}`
      : null,
    repaymentMuxId: muxId,
    muxedContractAddress:
      muxId > 0
        ? encodeMuxedContract(CLEARMUX_CONFIG.contractId, muxId)
        : null,
  };
}
