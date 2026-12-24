import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Address, Keypair, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import {
  CONTRACT_ID,
  REFLECTOR_CRYPTO_ORACLE,
  RPC_URL,
  TOKEN_ID,
} from "./lib/constants.mjs";
import { encodeMuxedContractAddress } from "./lib/mux.mjs";
import {
  clearMuxContract,
  fundAccount,
  getTokenBalance,
  invokeWrite,
  simulateRead,
} from "./lib/soroban.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function fmtXlm(stroops) {
  return (Number(stroops) / 1e7).toFixed(2);
}

async function main() {
  console.log("=================================================================");
  console.log("  ClearMux — Protocol 30 W... Checkout & Private Split Proof");
  console.log("=================================================================");
  console.log(`Contract ID : ${CONTRACT_ID}`);
  console.log(`Token (SAC) : ${TOKEN_ID} (Native XLM SAC)`);
  console.log(`Oracle      : ${REFLECTOR_CRYPTO_ORACLE} (Reflector SEP-40)\n`);

  const merchant = Keypair.random();
  const primaryRecipient = Keypair.random();
  const feeRecipient = Keypair.random();
  const payer = Keypair.random();

  console.log("1. Funding 4 ephemeral Testnet accounts via Friendbot...");
  await fundAccount(merchant.publicKey(), "Merchant");
  await fundAccount(primaryRecipient.publicKey(), "Primary Recipient");
  await fundAccount(feeRecipient.publicKey(), "Fee Desk");
  await fundAccount(payer.publicKey(), "Payer");

  const orderLabel = `ORD-2026-${Math.floor(1000 + Math.random() * 9000)}`;
  const amountStroops = 100_0000000n; // 100.00 XLM
  const feeBps = 1500; // 85% primary / 15% platform desk
  const expiresAt = BigInt(Math.floor(Date.now() / 1000) + 7 * 86400);

  // Step 2: Query live Reflector XLM/USD price & set 95% USD floor
  const xlmAsset = nativeToScVal([
    xdr.ScVal.scvSymbol("Other"),
    xdr.ScVal.scvSymbol("XLM"),
  ]);
  const oraclesVec = nativeToScVal([new Address(REFLECTOR_CRYPTO_ORACLE)]);
  const fxQuote = await simulateRead(
    merchant.publicKey(),
    clearMuxContract,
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
  console.log(
    `2. Live Reflector XLM/USD: $${(Number(liveXlmUsd14) / 1e14).toFixed(6)} -> Floor: $${(Number(minUsdFloor14) / 1e14).toFixed(6)}`
  );

  // Step 3: Compute Protocol 25 BN254 Poseidon2 split commitment
  const salt = crypto.randomBytes(32);
  const saltHex = salt.toString("hex");
  const commBuf = await simulateRead(
    merchant.publicKey(),
    clearMuxContract,
    "compute_split_commitment",
    [
      new Address(primaryRecipient.publicKey()).toScVal(),
      new Address(feeRecipient.publicKey()).toScVal(),
      nativeToScVal(feeBps, { type: "u32" }),
      nativeToScVal(salt, { type: "bytes" }),
    ]
  );
  const splitCommitmentHex = Buffer.from(commBuf).toString("hex");
  console.log(`3. Poseidon2 Split Commitment: 0x${splitCommitmentHex}\n`);

  // Step 4: Open checkout route -> mints Protocol 30 W... address
  console.log("4. [Tx 1] Merchant opens checkout route on-chain...");
  const openTx = await invokeWrite(merchant, "open_route", [
    new Address(merchant.publicKey()).toScVal(),
    new Address(TOKEN_ID).toScVal(),
    nativeToScVal(amountStroops, { type: "i128" }),
    nativeToScVal(Buffer.from(commBuf), { type: "bytes" }),
    nativeToScVal(minUsdFloor14, { type: "i128" }),
    nativeToScVal(expiresAt, { type: "u64" }),
  ]);
  const muxId = Number(openTx.value.mux_id);
  const muxedAddressW = encodeMuxedContractAddress(CONTRACT_ID, muxId);
  console.log(`   Tx Hash : ${openTx.hash}`);
  console.log(`   Mux ID  : ${muxId}`);
  console.log(`   W...    : ${muxedAddressW}\n`);

  // Step 5: Tampered split proof (+1 bps) refused on-chain
  console.log("5. [Guard 1] Attempting settlement with tampered split (+1 bps)...");
  try {
    await simulateRead(payer.publicKey(), clearMuxContract, "pay_muxed_route", [
      new Address(payer.publicKey()).toScVal(),
      Address.fromString(muxedAddressW).toScVal(),
      new Address(TOKEN_ID).toScVal(),
      nativeToScVal(amountStroops, { type: "i128" }),
      new Address(primaryRecipient.publicKey()).toScVal(),
      new Address(feeRecipient.publicKey()).toScVal(),
      nativeToScVal(feeBps + 1, { type: "u32" }),
      nativeToScVal(salt, { type: "bytes" }),
      oraclesVec,
      xlmAsset,
      nativeToScVal(3600n, { type: "u64" }),
      nativeToScVal(250, { type: "u32" }),
    ]);
    throw new Error("Expected tampered split to fail");
  } catch (err) {
    const msg = String(err.message || err);
    if (!msg.includes("Error(Contract, #11)")) {
      throw new Error(`Expected Error(Contract, #11) [SplitProofInvalid], got: ${msg}`);
    }
    console.log("   REFUSED : Error(Contract, #11) -> SplitProofInvalid\n");
  }

  // Step 6: Valid settlement to Protocol 30 W... address
  console.log("6. [Tx 2] Payer settles 100.00 XLM to W... checkout address...");
  const pBefore = await getTokenBalance(payer.publicKey(), primaryRecipient.publicKey());
  const fBefore = await getTokenBalance(payer.publicKey(), feeRecipient.publicKey());

  const payTx = await invokeWrite(payer, "pay_muxed_route", [
    new Address(payer.publicKey()).toScVal(),
    Address.fromString(muxedAddressW).toScVal(),
    new Address(TOKEN_ID).toScVal(),
    nativeToScVal(amountStroops, { type: "i128" }),
    new Address(primaryRecipient.publicKey()).toScVal(),
    new Address(feeRecipient.publicKey()).toScVal(),
    nativeToScVal(feeBps, { type: "u32" }),
    nativeToScVal(salt, { type: "bytes" }),
    oraclesVec,
    xlmAsset,
    nativeToScVal(3600n, { type: "u64" }),
    nativeToScVal(250, { type: "u32" }),
  ]);

  const pAfter = await getTokenBalance(payer.publicKey(), primaryRecipient.publicKey());
  const fAfter = await getTokenBalance(payer.publicKey(), feeRecipient.publicKey());
  const cAfter = await getTokenBalance(payer.publicKey(), CONTRACT_ID);
  console.log(`   Tx Hash          : ${payTx.hash}`);
  console.log(`   Primary Received : +${fmtXlm(pAfter - pBefore)} XLM (85%)`);
  console.log(`   Desk Fee Received: +${fmtXlm(fAfter - fBefore)} XLM (15%)`);
  console.log(`   Contract Custody : ${fmtXlm(cAfter)} XLM\n`);

  // Step 7: Duplicate payment attempt to same W... address refused
  console.log("7. [Guard 2] Replaying payment to the same W... checkout address...");
  try {
    await simulateRead(payer.publicKey(), clearMuxContract, "pay_muxed_route", [
      new Address(payer.publicKey()).toScVal(),
      Address.fromString(muxedAddressW).toScVal(),
      new Address(TOKEN_ID).toScVal(),
      nativeToScVal(amountStroops, { type: "i128" }),
      new Address(primaryRecipient.publicKey()).toScVal(),
      new Address(feeRecipient.publicKey()).toScVal(),
      nativeToScVal(feeBps, { type: "u32" }),
      nativeToScVal(salt, { type: "bytes" }),
      oraclesVec,
      xlmAsset,
      nativeToScVal(3600n, { type: "u64" }),
      nativeToScVal(250, { type: "u32" }),
    ]);
    throw new Error("Expected duplicate payment to fail");
  } catch (err) {
    const msg = String(err.message || err);
    if (!msg.includes("Error(Contract, #3)")) {
      throw new Error(`Expected Error(Contract, #3) [RouteAlreadyPaid], got: ${msg}`);
    }
    console.log("   REFUSED : Error(Contract, #3) -> RouteAlreadyPaid\n");
  }

  const stats = await simulateRead(merchant.publicKey(), clearMuxContract, "get_stats", []);

  const proof = {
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
      amountXlm: fmtXlm(amountStroops),
      amountStroops: amountStroops.toString(),
      primaryShareXlm: fmtXlm(pAfter - pBefore),
      feeShareXlm: fmtXlm(fAfter - fBefore),
      feeBps,
      liveXlmUsd: (Number(liveXlmUsd14) / 1e14).toFixed(6),
      minUsdFloor: (Number(minUsdFloor14) / 1e14).toFixed(6),
      minUsdFloor14Dec: minUsdFloor14.toString(),
      splitCommitment: `0x${splitCommitmentHex}`,
      receiptSalt: `0x${saltHex}`,
      contractCustodyXlm: fmtXlm(cAfter),
    },
    actors: {
      merchant: merchant.publicKey(),
      primaryRecipient: primaryRecipient.publicKey(),
      feeRecipient: feeRecipient.publicKey(),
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
      totalOpened: Number(stats.total_opened ?? 0),
      totalPaid: Number(stats.total_paid ?? 0),
      totalCancelled: Number(stats.total_cancelled ?? 0),
      totalVolumeXlm: fmtXlm(BigInt(stats.total_volume_stroops ?? 0)),
    },
  };

  fs.writeFileSync(path.join(ROOT, "testnet-proof.json"), JSON.stringify(proof, null, 2));
  fs.mkdirSync(path.join(ROOT, "web", "src", "data"), { recursive: true });
  fs.writeFileSync(
    path.join(ROOT, "web", "src", "data", "testnet-proof.json"),
    JSON.stringify(proof, null, 2)
  );

  console.log("=================================================================");
  console.log("  LIVE TESTNET CLEARING CYCLE VERIFIED & SAVED!");
  console.log("=================================================================");
}

main().catch((err) => {
  console.error("Demo failed:", err);
  process.exit(1);
});
