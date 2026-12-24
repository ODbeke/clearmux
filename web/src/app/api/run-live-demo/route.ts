import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  Address,
  Contract,
  Keypair,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";
import {
  CONTRACT_ID,
  RPC_URL,
  TOKEN_ID,
  encodeMuxedContractAddress,
  fundEphemeralTestnetAccount,
} from "@/lib/stellar";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function sha256(str: string) {
  return crypto.createHash("sha256").update(str).digest();
}

async function simulateRead(
  server: rpc.Server,
  source: Keypair,
  contract: Contract,
  method: string,
  args: ReturnType<Address["toScVal"]>[]
) {
  const account = await server.getAccount(source.publicKey());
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
    throw new Error(`No simulation result for ${method}`);
  }
  return scValToNative(sim.result.retval);
}

async function invokeWrite(
  server: rpc.Server,
  signer: Keypair,
  contract: Contract,
  method: string,
  args: ReturnType<Address["toScVal"]>[]
) {
  const account = await server.getAccount(signer.publicKey());
  const rawTx = new TransactionBuilder(account, {
    fee: "100000",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(contract.call(method, ...args))
    .setTimeout(60)
    .build();

  const prepared = await server.prepareTransaction(rawTx);
  prepared.sign(signer);

  const sent = await server.sendTransaction(prepared);
  if (sent.status === "ERROR") {
    throw new Error(`sendTransaction failed for ${method}`);
  }

  let poll = await server.getTransaction(sent.hash);
  let attempts = 0;
  while (poll.status === "NOT_FOUND" && attempts < 30) {
    await new Promise((r) => setTimeout(r, 1500));
    poll = await server.getTransaction(sent.hash);
    attempts++;
  }
  if (poll.status !== "SUCCESS") {
    throw new Error(`Tx ${sent.hash} ended with ${poll.status}`);
  }
  const value = poll.returnValue ? scValToNative(poll.returnValue) : null;
  return { hash: sent.hash, ledger: poll.ledger, value };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const invoiceNumber =
      String(body.invoiceNumber || "").trim() ||
      `INV-NG-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const buyerEntity =
      String(body.buyerEntity || "").trim() || "LAGOS-AGRO-DISTRIBUTORS-LTD";
    const faceValueXlmNum = Math.min(
      Math.max(Number(body.faceValueXlm) || 100, 10),
      500
    );
    const feeBpsA = Math.min(Math.max(Number(body.feeBpsA) || 500, 50), 2500);

    const faceValueStroops = BigInt(Math.round(faceValueXlmNum * 1e7));
    const advanceAStroops =
      (faceValueStroops * BigInt(10000 - feeBpsA)) / 10000n;
    const dueDate = BigInt(Math.floor(Date.now() / 1000) + 30 * 86400);

    const server = new rpc.Server(RPC_URL);
    const contract = new Contract(CONTRACT_ID);

    const supplier = Keypair.random();
    const buyer = Keypair.random();
    const lenderA = Keypair.random();
    const lenderB = Keypair.random();

    await Promise.all([
      fundEphemeralTestnetAccount(supplier),
      fundEphemeralTestnetAccount(buyer),
      fundEphemeralTestnetAccount(lenderA),
      fundEphemeralTestnetAccount(lenderB),
    ]);

    // 1. Protocol 25 BN254 Poseidon2 invoice fingerprint
    const fpBuf = await simulateRead(
      server,
      supplier,
      contract,
      "compute_invoice_fingerprint",
      [
        nativeToScVal(sha256(invoiceNumber), { type: "bytes" }),
        nativeToScVal(sha256(buyerEntity), { type: "bytes" }),
        nativeToScVal(faceValueStroops, { type: "i128" }),
        nativeToScVal(dueDate, { type: "u64" }),
      ]
    );
    const fingerprintHex = Buffer.from(fpBuf).toString("hex");

    // 2. Register invoice
    const regTx = await invokeWrite(
      server,
      supplier,
      contract,
      "register_invoice",
      [
        new Address(supplier.publicKey()).toScVal(),
        new Address(buyer.publicKey()).toScVal(),
        nativeToScVal(Buffer.from(fpBuf), { type: "bytes" }),
        nativeToScVal(dueDate, { type: "u64" }),
      ]
    );

    // 3. Buyer attests invoice
    const attTx = await invokeWrite(server, buyer, contract, "attest_invoice", [
      new Address(buyer.publicKey()).toScVal(),
      nativeToScVal(Buffer.from(fpBuf), { type: "bytes" }),
    ]);

    // 4. Lender A computes salted Poseidon2 terms commitment & finances
    const saltA = crypto.randomBytes(32);
    const termsABuf = await simulateRead(
      server,
      lenderA,
      contract,
      "compute_terms_commitment",
      [
        nativeToScVal(Buffer.from(fpBuf), { type: "bytes" }),
        nativeToScVal(advanceAStroops, { type: "i128" }),
        nativeToScVal(feeBpsA, { type: "u32" }),
        nativeToScVal(saltA, { type: "bytes" }),
      ]
    );
    const termsAHex = Buffer.from(termsABuf).toString("hex");

    const finTx = await invokeWrite(
      server,
      lenderA,
      contract,
      "finance_invoice",
      [
        new Address(lenderA.publicKey()).toScVal(),
        nativeToScVal(Buffer.from(fpBuf), { type: "bytes" }),
        new Address(TOKEN_ID).toScVal(),
        nativeToScVal(advanceAStroops, { type: "i128" }),
        nativeToScVal(Buffer.from(termsABuf), { type: "bytes" }),
      ]
    );

    const muxId = Number(finTx.value.repayment_mux_id);
    const muxedContractW = encodeMuxedContractAddress(CONTRACT_ID, muxId);

    // 5. Lender B attempts double-financing -> rejected on-chain
    const saltB = crypto.randomBytes(32);
    const termsBBuf = await simulateRead(
      server,
      lenderB,
      contract,
      "compute_terms_commitment",
      [
        nativeToScVal(Buffer.from(fpBuf), { type: "bytes" }),
        nativeToScVal(advanceAStroops, { type: "i128" }),
        nativeToScVal(400, { type: "u32" }),
        nativeToScVal(saltB, { type: "bytes" }),
      ]
    );

    let blockedReason = "Error(Contract, #4) — ClearMuxError::AlreadyFinanced";
    try {
      await simulateRead(server, lenderB, contract, "finance_invoice", [
        new Address(lenderB.publicKey()).toScVal(),
        nativeToScVal(Buffer.from(fpBuf), { type: "bytes" }),
        new Address(TOKEN_ID).toScVal(),
        nativeToScVal(advanceAStroops, { type: "i128" }),
        nativeToScVal(Buffer.from(termsBBuf), { type: "bytes" }),
      ]);
      throw new Error("Expected double-financing to revert");
    } catch (err) {
      const msg = String(err instanceof Error ? err.message : err);
      if (!msg.includes("Error(Contract, #4)")) {
        throw err;
      }
      blockedReason = "Error(Contract, #4) — ClearMuxError::AlreadyFinanced";
    }

    // 6. Buyer settles via Protocol 30 W... muxed contract address
    const settleTx = await invokeWrite(
      server,
      buyer,
      contract,
      "settle_invoice",
      [
        new Address(buyer.publicKey()).toScVal(),
        Address.fromString(muxedContractW).toScVal(),
        new Address(TOKEN_ID).toScVal(),
        nativeToScVal(faceValueStroops, { type: "i128" }),
      ]
    );

    const rawStats = await simulateRead(server, supplier, contract, "get_stats", []);

    return NextResponse.json({
      network: "Stellar Testnet (Protocol 30 Bell)",
      rpcUrl: RPC_URL,
      contractId: CONTRACT_ID,
      tokenId: TOKEN_ID,
      generatedAt: new Date().toISOString(),
      invoiceDemo: {
        offChainRef: invoiceNumber,
        buyerEntity,
        faceValueXlm: (Number(faceValueStroops) / 1e7).toFixed(2),
        advanceAXlm: (Number(advanceAStroops) / 1e7).toFixed(2),
        feeBpsA,
        poseidon2Fingerprint: `0x${fingerprintHex}`,
        termsCommitmentA: `0x${termsAHex}`,
        repaymentMuxId: muxId,
        muxedContractAddress: muxedContractW,
      },
      actors: {
        supplier: supplier.publicKey(),
        buyer: buyer.publicKey(),
        lenderA: lenderA.publicKey(),
        lenderB: lenderB.publicKey(),
      },
      transactions: {
        register: {
          hash: regTx.hash,
          ledger: regTx.ledger,
          explorerUrl: `https://stellar.expert/explorer/testnet/tx/${regTx.hash}`,
        },
        attest: {
          hash: attTx.hash,
          ledger: attTx.ledger,
          explorerUrl: `https://stellar.expert/explorer/testnet/tx/${attTx.hash}`,
        },
        financeByLenderA: {
          hash: finTx.hash,
          ledger: finTx.ledger,
          explorerUrl: `https://stellar.expert/explorer/testnet/tx/${finTx.hash}`,
        },
        doubleFinanceBlockedForLenderB: {
          status: "REJECTED_ON_CHAIN",
          contractError: blockedReason,
        },
        settleViaMuxedContract: {
          hash: settleTx.hash,
          ledger: settleTx.ledger,
          muxedContractAddress: muxedContractW,
          explorerUrl: `https://stellar.expert/explorer/testnet/tx/${settleTx.hash}`,
        },
      },
      registryStats: {
        totalRegistered: Number(rawStats.total_registered ?? 0),
        totalAttested: Number(rawStats.total_attested ?? 0),
        totalFinanced: Number(rawStats.total_financed ?? 0),
        totalSettled: Number(rawStats.total_settled ?? 0),
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
