import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  Address,
  Contract,
  Keypair,
  Networks,
  StrKey,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import {
  CONTRACT_ID,
  REFLECTOR_CRYPTO_ORACLE,
  RPC_URL,
  TOKEN_ID,
  encodeMuxedContractAddress,
  fundEphemeralTestnetAccount,
  fundPublicKeyOnTestnet,
} from "@/lib/stellar";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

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
    const orderLabel =
      String(body.orderLabel || "").trim() ||
      `ORD-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const amountXlmNum = Math.min(Math.max(Number(body.amountXlm) || 100, 10), 500);
    const feeBps = Math.min(Math.max(Number(body.feeBps) ?? 1500, 0), 5000);

    const amountStroops = BigInt(Math.round(amountXlmNum * 1e7));
    const expiresAt = BigInt(Math.floor(Date.now() / 1000) + 7 * 86400);

    const server = new rpc.Server(RPC_URL);
    const contract = new Contract(CONTRACT_ID);
    const tokenContract = new Contract(TOKEN_ID);

    const merchant = Keypair.random();
    const payer = Keypair.random();

    const customPrimary = String(body.primaryRecipient || "").trim();
    const customFee = String(body.feeRecipient || "").trim();

    let primaryAddr: string;
    let feeAddr: string;

    if (customPrimary) {
      if (!StrKey.isValidEd25519PublicKey(customPrimary)) {
        return NextResponse.json(
          { error: "Invalid Freelancer wallet address. Must be a valid Stellar G... public key." },
          { status: 400 }
        );
      }
      primaryAddr = customPrimary;
      await server.getAccount(primaryAddr).catch(() => fundPublicKeyOnTestnet(primaryAddr));
    } else {
      const kp = Keypair.random();
      await fundEphemeralTestnetAccount(kp);
      primaryAddr = kp.publicKey();
    }

    if (customFee) {
      if (!StrKey.isValidEd25519PublicKey(customFee)) {
        return NextResponse.json(
          { error: "Invalid Agency wallet address. Must be a valid Stellar G... public key." },
          { status: 400 }
        );
      }
      feeAddr = customFee;
      if (feeAddr !== primaryAddr) {
        await server.getAccount(feeAddr).catch(() => fundPublicKeyOnTestnet(feeAddr));
      }
    } else {
      const kp = Keypair.random();
      await fundEphemeralTestnetAccount(kp);
      feeAddr = kp.publicKey();
    }

    await fundEphemeralTestnetAccount(merchant);
    await fundEphemeralTestnetAccount(payer);

    const xlmAsset = nativeToScVal([
      xdr.ScVal.scvSymbol("Other"),
      xdr.ScVal.scvSymbol("XLM"),
    ]);
    const oraclesVec = nativeToScVal([new Address(REFLECTOR_CRYPTO_ORACLE)]);
    const fxQuote = await simulateRead(
      server,
      merchant,
      contract,
      "quote_fx_price_guard",
      [
        oraclesVec,
        xlmAsset,
        nativeToScVal(3600n, { type: "u64" }),
        nativeToScVal(250, { type: "u32" }),
      ]
    );
    const liveXlmUsd14 = BigInt(fxQuote.median_price);
    const minUsdFloor14 = (liveXlmUsd14 * 95n) / 100n;

    const salt = crypto.randomBytes(32);
    const commBuf = await simulateRead(
      server,
      merchant,
      contract,
      "compute_split_commitment",
      [
        new Address(primaryAddr).toScVal(),
        new Address(feeAddr).toScVal(),
        nativeToScVal(feeBps, { type: "u32" }),
        nativeToScVal(salt, { type: "bytes" }),
      ]
    );

    const openTx = await invokeWrite(server, merchant, contract, "open_route", [
      new Address(merchant.publicKey()).toScVal(),
      new Address(TOKEN_ID).toScVal(),
      nativeToScVal(amountStroops, { type: "i128" }),
      nativeToScVal(Buffer.from(commBuf), { type: "bytes" }),
      nativeToScVal(minUsdFloor14, { type: "i128" }),
      nativeToScVal(expiresAt, { type: "u64" }),
    ]);
    const muxId = Number(openTx.value.mux_id);
    const muxedAddressW = encodeMuxedContractAddress(CONTRACT_ID, muxId);

    // Check tampered split proof (+1 bps) refuses
    const tamperedBps = feeBps < 10000 ? feeBps + 1 : feeBps - 1;
    try {
      await simulateRead(server, payer, contract, "pay_muxed_route", [
        new Address(payer.publicKey()).toScVal(),
        Address.fromString(muxedAddressW).toScVal(),
        new Address(TOKEN_ID).toScVal(),
        nativeToScVal(amountStroops, { type: "i128" }),
        new Address(primaryAddr).toScVal(),
        new Address(feeAddr).toScVal(),
        nativeToScVal(tamperedBps, { type: "u32" }),
        nativeToScVal(salt, { type: "bytes" }),
        oraclesVec,
        xlmAsset,
        nativeToScVal(3600n, { type: "u64" }),
        nativeToScVal(250, { type: "u32" }),
      ]);
      throw new Error("Expected tampered split to revert");
    } catch (err) {
      const msg = String(err instanceof Error ? err.message : err);
      if (!msg.includes("Error(Contract, #11)")) throw err;
    }

    const pBefore = BigInt(
      await simulateRead(server, payer, tokenContract, "balance", [
        new Address(primaryAddr).toScVal(),
      ])
    );
    const fBefore = BigInt(
      await simulateRead(server, payer, tokenContract, "balance", [
        new Address(feeAddr).toScVal(),
      ])
    );

    const payTx = await invokeWrite(server, payer, contract, "pay_muxed_route", [
      new Address(payer.publicKey()).toScVal(),
      Address.fromString(muxedAddressW).toScVal(),
      new Address(TOKEN_ID).toScVal(),
      nativeToScVal(amountStroops, { type: "i128" }),
      new Address(primaryAddr).toScVal(),
      new Address(feeAddr).toScVal(),
      nativeToScVal(feeBps, { type: "u32" }),
      nativeToScVal(salt, { type: "bytes" }),
      oraclesVec,
      xlmAsset,
      nativeToScVal(3600n, { type: "u64" }),
      nativeToScVal(250, { type: "u32" }),
    ]);

    const pAfter = BigInt(
      await simulateRead(server, payer, tokenContract, "balance", [
        new Address(primaryAddr).toScVal(),
      ])
    );
    const fAfter = BigInt(
      await simulateRead(server, payer, tokenContract, "balance", [
        new Address(feeAddr).toScVal(),
      ])
    );

    // Check replay payment to same W... refuses
    try {
      await simulateRead(server, payer, contract, "pay_muxed_route", [
        new Address(payer.publicKey()).toScVal(),
        Address.fromString(muxedAddressW).toScVal(),
        new Address(TOKEN_ID).toScVal(),
        nativeToScVal(amountStroops, { type: "i128" }),
        new Address(primaryAddr).toScVal(),
        new Address(feeAddr).toScVal(),
        nativeToScVal(feeBps, { type: "u32" }),
        nativeToScVal(salt, { type: "bytes" }),
        oraclesVec,
        xlmAsset,
        nativeToScVal(3600n, { type: "u64" }),
        nativeToScVal(250, { type: "u32" }),
      ]);
      throw new Error("Expected replay payment to revert");
    } catch (err) {
      const msg = String(err instanceof Error ? err.message : err);
      if (!msg.includes("Error(Contract, #3)")) throw err;
    }

    const rawStats = await simulateRead(server, merchant, contract, "get_stats", []);
    const fmt = (s: bigint) => (Number(s) / 1e7).toFixed(2);
    const expectedFeeStroops = (amountStroops * BigInt(feeBps)) / 10000n;
    const expectedPrimaryStroops = amountStroops - expectedFeeStroops;
    const sameRecipient = primaryAddr === feeAddr;

    return NextResponse.json({
      network: "Stellar Testnet (Protocol 30 Bell)",
      rpcUrl: RPC_URL,
      contractId: CONTRACT_ID,
      tokenId: TOKEN_ID,
      oracleId: REFLECTOR_CRYPTO_ORACLE,
      generatedAt: new Date().toISOString(),
      route: {
        orderLabel,
        muxId,
        muxedAddress: muxedAddressW,
        amountXlm: fmt(amountStroops),
        amountStroops: amountStroops.toString(),
        primaryShareXlm: fmt(sameRecipient ? expectedPrimaryStroops : pAfter - pBefore),
        feeShareXlm: fmt(sameRecipient ? expectedFeeStroops : fAfter - fBefore),
        feeBps,
        liveXlmUsd: (Number(liveXlmUsd14) / 1e14).toFixed(6),
        minUsdFloor: (Number(minUsdFloor14) / 1e14).toFixed(6),
        minUsdFloor14Dec: minUsdFloor14.toString(),
        splitCommitment: `0x${Buffer.from(commBuf).toString("hex")}`,
        receiptSalt: `0x${salt.toString("hex")}`,
        contractCustodyXlm: "0.00",
      },
      actors: {
        merchant: merchant.publicKey(),
        primaryRecipient: primaryAddr,
        feeRecipient: feeAddr,
        payer: payer.publicKey(),
      },
      checks: {
        openRoute: {
          verdict: "ALLOW",
          hash: openTx.hash,
          ledger: openTx.ledger,
          explorerUrl: `https://stellar.expert/explorer/testnet/tx/${openTx.hash}`,
        },
        payMuxedOnce: {
          verdict: "SETTLED",
          hash: payTx.hash,
          ledger: payTx.ledger,
          explorerUrl: `https://stellar.expert/explorer/testnet/tx/${payTx.hash}`,
        },
        replaySameMuxedAddress: {
          verdict: "REFUSE",
          code: "Error(Contract, #3) · RouteAlreadyPaid",
        },
        tamperSplitOneBps: {
          verdict: "REFUSE",
          code: "Error(Contract, #11) · SplitProofInvalid",
        },
      },
      stats: {
        totalOpened: Number(rawStats.total_opened ?? 0),
        totalPaid: Number(rawStats.total_paid ?? 0),
        totalCancelled: Number(rawStats.total_cancelled ?? 0),
        totalVolumeXlm: fmt(BigInt(rawStats.total_volume_stroops ?? 0)),
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
