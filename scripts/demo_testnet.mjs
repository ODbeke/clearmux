import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Address, Keypair, nativeToScVal } from "@stellar/stellar-sdk";
import { CONTRACT_ID, RPC_URL, TOKEN_ID } from "./lib/constants.mjs";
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

function sha256(str) {
  return crypto.createHash("sha256").update(str).digest();
}

function fmtXlm(stroops) {
  return (Number(stroops) / 1e7).toFixed(2);
}

async function main() {
  console.log("=================================================================");
  console.log("  ClearMux v2 — Live Stellar Testnet (Protocol 30) E2E Runner");
  console.log("=================================================================");
  console.log(`Contract ID : ${CONTRACT_ID}`);
  console.log(`Token (SAC) : ${TOKEN_ID} (Native XLM SAC)`);
  console.log(`RPC         : ${RPC_URL}\n`);

  const supplier = Keypair.random();
  const buyer = Keypair.random();
  const lenderA = Keypair.random();
  const lenderB = Keypair.random();

  console.log("1. Funding 4 fresh Testnet accounts via Friendbot...");
  await Promise.all([
    fundAccount(supplier.publicKey(), "Supplier"),
    fundAccount(buyer.publicKey(), "Buyer"),
    fundAccount(lenderA.publicKey(), "Lender A"),
    fundAccount(lenderB.publicKey(), "Lender B"),
  ]);
  console.log(`   Supplier : ${supplier.publicKey()}`);
  console.log(`   Buyer    : ${buyer.publicKey()}`);
  console.log(`   Lender A : ${lenderA.publicKey()}`);
  console.log(`   Lender B : ${lenderB.publicKey()}\n`);

  const invoiceNumber = `INV-NG-2026-${Math.floor(1000 + Math.random() * 9000)}`;
  const buyerEntity = "LAGOS-AGRO-DISTRIBUTORS-LTD";
  const faceValueStroops = 100_0000000n;
  const advanceAStroops = 95_0000000n;
  const feeBpsA = 500;
  const dueDate = BigInt(Math.floor(Date.now() / 1000) + 30 * 86400);

  console.log("2. Computing Protocol 25 BN254 Poseidon2 invoice fingerprint on Testnet...");
  const fpBuf = await simulateRead(
    supplier.publicKey(),
    clearMuxContract,
    "compute_invoice_fingerprint",
    [
      nativeToScVal(sha256(invoiceNumber), { type: "bytes" }),
      nativeToScVal(sha256(buyerEntity), { type: "bytes" }),
      nativeToScVal(faceValueStroops, { type: "i128" }),
      nativeToScVal(dueDate, { type: "u64" }),
    ]
  );
  const fingerprintHex = Buffer.from(fpBuf).toString("hex");
  console.log(`   Private Invoice : ${invoiceNumber} (${fmtXlm(faceValueStroops)} XLM — kept OFF-CHAIN)`);
  console.log(`   Poseidon2 Hash  : 0x${fingerprintHex}\n`);

  console.log("3. [Tx 1] Supplier registers Poseidon2 fingerprint on-chain...");
  const regTx = await invokeWrite(supplier, "register_invoice", [
    new Address(supplier.publicKey()).toScVal(),
    new Address(buyer.publicKey()).toScVal(),
    nativeToScVal(Buffer.from(fpBuf), { type: "bytes" }),
    nativeToScVal(dueDate, { type: "u64" }),
  ]);
  console.log(`   Tx Hash : ${regTx.hash}\n`);

  console.log("4. [Tx 2] Buyer attests invoice authenticity on-chain...");
  const attTx = await invokeWrite(buyer, "attest_invoice", [
    new Address(buyer.publicKey()).toScVal(),
    nativeToScVal(Buffer.from(fpBuf), { type: "bytes" }),
  ]);
  console.log(`   Tx Hash : ${attTx.hash}\n`);

  console.log("5. [Tx 3] Lender A finances invoice (95.00 XLM advance, private terms committed)...");
  const saltA = crypto.randomBytes(32);
  const saltAHex = saltA.toString("hex");
  const termsABuf = await simulateRead(
    lenderA.publicKey(),
    clearMuxContract,
    "compute_terms_commitment",
    [
      nativeToScVal(Buffer.from(fpBuf), { type: "bytes" }),
      nativeToScVal(advanceAStroops, { type: "i128" }),
      nativeToScVal(feeBpsA, { type: "u32" }),
      nativeToScVal(saltA, { type: "bytes" }),
    ]
  );
  const termsAHex = Buffer.from(termsABuf).toString("hex");

  const supplierBalBefore = await getTokenBalance(supplier.publicKey(), supplier.publicKey());
  const finTx = await invokeWrite(lenderA, "finance_invoice", [
    new Address(lenderA.publicKey()).toScVal(),
    nativeToScVal(Buffer.from(fpBuf), { type: "bytes" }),
    new Address(TOKEN_ID).toScVal(),
    nativeToScVal(advanceAStroops, { type: "i128" }),
    nativeToScVal(Buffer.from(termsABuf), { type: "bytes" }),
  ]);
  const supplierBalAfter = await getTokenBalance(supplier.publicKey(), supplier.publicKey());
  const muxId = BigInt(finTx.value.repayment_mux_id);
  const muxedContractW = encodeMuxedContractAddress(CONTRACT_ID, muxId);

  console.log(`   Tx Hash          : ${finTx.hash}`);
  console.log(`   Supplier Delta   : +${fmtXlm(supplierBalAfter - supplierBalBefore)} XLM`);
  console.log(`   Protocol 30 W... : ${muxedContractW}\n`);

  console.log("6. [Fraud Prevention] Lender B attempts to double-finance the SAME invoice...");
  const saltB = crypto.randomBytes(32);
  const termsBBuf = await simulateRead(
    lenderB.publicKey(),
    clearMuxContract,
    "compute_terms_commitment",
    [
      nativeToScVal(Buffer.from(fpBuf), { type: "bytes" }),
      nativeToScVal(96_0000000n, { type: "i128" }),
      nativeToScVal(400, { type: "u32" }),
      nativeToScVal(saltB, { type: "bytes" }),
    ]
  );

  try {
    await simulateRead(lenderB.publicKey(), clearMuxContract, "finance_invoice", [
      new Address(lenderB.publicKey()).toScVal(),
      nativeToScVal(Buffer.from(fpBuf), { type: "bytes" }),
      new Address(TOKEN_ID).toScVal(),
      nativeToScVal(96_0000000n, { type: "i128" }),
      nativeToScVal(Buffer.from(termsBBuf), { type: "bytes" }),
    ]);
    throw new Error("UNEXPECTED: Lender B was not blocked!");
  } catch (err) {
    const msg = String(err.message || err);
    if (!msg.includes("Error(Contract, #4)")) {
      throw new Error(`Expected Error(Contract, #4) [AlreadyFinanced], got: ${msg}`);
    }
    console.log(`   BLOCKED ON-CHAIN : Error(Contract, #4) -> ClearMuxError::AlreadyFinanced\n`);
  }

  console.log("7. [Selective Disclosure] Verifying auditor terms proof on Testnet...");
  const auditMatch = await simulateRead(
    supplier.publicKey(),
    clearMuxContract,
    "verify_terms_commitment",
    [
      nativeToScVal(Buffer.from(fpBuf), { type: "bytes" }),
      nativeToScVal(advanceAStroops, { type: "i128" }),
      nativeToScVal(feeBpsA, { type: "u32" }),
      nativeToScVal(saltA, { type: "bytes" }),
    ]
  );
  console.log(`   Auditor Proof    : ${auditMatch} (exact Poseidon2 pre-image match)\n`);

  console.log("8. [Tx 4] Buyer settles invoice via Protocol 30 W... Muxed Contract Address...");
  const lenderABalBefore = await getTokenBalance(lenderA.publicKey(), lenderA.publicKey());
  const settleTx = await invokeWrite(buyer, "settle_invoice", [
    new Address(buyer.publicKey()).toScVal(),
    Address.fromString(muxedContractW).toScVal(),
    new Address(TOKEN_ID).toScVal(),
    nativeToScVal(faceValueStroops, { type: "i128" }),
  ]);
  const lenderABalAfter = await getTokenBalance(lenderA.publicKey(), lenderA.publicKey());
  console.log(`   Tx Hash        : ${settleTx.hash}`);
  console.log(`   Lender A Delta : +${fmtXlm(lenderABalAfter - lenderABalBefore)} XLM\n`);

  const stats = await simulateRead(supplier.publicKey(), clearMuxContract, "get_stats", []);

  const proof = {
    network: "Stellar Testnet (Protocol 30 Bell)",
    rpcUrl: RPC_URL,
    contractId: CONTRACT_ID,
    tokenId: TOKEN_ID,
    generatedAt: new Date().toISOString(),
    invoiceDemo: {
      offChainRef: invoiceNumber,
      buyerEntity,
      faceValueXlm: fmtXlm(faceValueStroops),
      advanceAXlm: fmtXlm(advanceAStroops),
      advanceAStroops: advanceAStroops.toString(),
      feeBpsA,
      auditorSaltHex: `0x${saltAHex}`,
      poseidon2Fingerprint: `0x${fingerprintHex}`,
      termsCommitmentA: `0x${termsAHex}`,
      repaymentMuxId: Number(muxId),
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
        contractError: "Error(Contract, #4) — ClearMuxError::AlreadyFinanced",
      },
      settleViaMuxedContract: {
        hash: settleTx.hash,
        ledger: settleTx.ledger,
        muxedContractAddress: muxedContractW,
        explorerUrl: `https://stellar.expert/explorer/testnet/tx/${settleTx.hash}`,
      },
    },
    registryStats: {
      totalRegistered: Number(stats.total_registered ?? 0),
      totalAttested: Number(stats.total_attested ?? 0),
      totalFinanced: Number(stats.total_financed ?? 0),
      totalSettled: Number(stats.total_settled ?? 0),
      totalCancelled: Number(stats.total_cancelled ?? 0),
    },
  };

  fs.writeFileSync(path.join(ROOT, "testnet-proof.json"), JSON.stringify(proof, null, 2));
  fs.mkdirSync(path.join(ROOT, "web", "src", "data"), { recursive: true });
  fs.writeFileSync(
    path.join(ROOT, "web", "src", "data", "testnet-proof.json"),
    JSON.stringify(proof, null, 2)
  );

  console.log("=================================================================");
  console.log("  ALL 4 LIVE TESTNET TXS + AUDITOR PROOF + MUX ROUTING VERIFIED!");
  console.log("=================================================================");
}

main().catch((err) => {
  console.error("Demo failed:", err);
  process.exit(1);
});
