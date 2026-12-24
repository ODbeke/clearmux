import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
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
} from "@stellar/stellar-sdk";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const RPC_URL = process.env.STELLAR_RPC_URL || "https://soroban-testnet.stellar.org";
const CONTRACT_ID =
  process.env.CLEARMUX_CONTRACT_ID ||
  "CDXVZFZSL3GHBZM7G5YIROSJWYQIHMBTMC6B6FUEJ47IOIWUZ2XVJRSO";
const TOKEN_ID =
  process.env.CLEARMUX_TOKEN_ID ||
  "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC"; // Native XLM SAC on Testnet

const server = new rpc.Server(RPC_URL);
const contract = new Contract(CONTRACT_ID);
const tokenContract = new Contract(TOKEN_ID);

function sha256(str) {
  return crypto.createHash("sha256").update(str).digest();
}

function encodeMuxedContractAddress(contractId, muxId) {
  const raw = StrKey.decodeContract(contractId);
  const idBuf = Buffer.alloc(8);
  idBuf.writeBigUInt64BE(BigInt(muxId));
  return StrKey.encodeMuxedContract(Buffer.concat([raw, idBuf]));
}

async function fundAccount(publicKey, label) {
  const res = await fetch(`https://friendbot.stellar.org?addr=${encodeURIComponent(publicKey)}`);
  if (!res.ok) {
    throw new Error(`Friendbot failed for ${label} (${publicKey}): ${res.status}`);
  }
  await res.json();
}

async function simulateRead(sourceKeypair, targetContract, method, args) {
  const account = await server.getAccount(sourceKeypair.publicKey());
  const tx = new TransactionBuilder(account, {
    fee: "100000",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(targetContract.call(method, ...args))
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) {
    throw new Error(sim.error);
  }
  return scValToNative(sim.result.retval);
}

async function invokeWrite(signerKeypair, method, args) {
  const account = await server.getAccount(signerKeypair.publicKey());
  const rawTx = new TransactionBuilder(account, {
    fee: "100000",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(contract.call(method, ...args))
    .setTimeout(60)
    .build();

  const prepared = await server.prepareTransaction(rawTx);
  prepared.sign(signerKeypair);

  const sent = await server.sendTransaction(prepared);
  if (sent.status === "ERROR") {
    throw new Error(`sendTransaction failed for ${method}: ${JSON.stringify(sent.errorResult)}`);
  }

  // Poll until confirmed
  let poll = await server.getTransaction(sent.hash);
  let attempts = 0;
  while (poll.status === "NOT_FOUND" && attempts < 30) {
    await new Promise((r) => setTimeout(r, 1500));
    poll = await server.getTransaction(sent.hash);
    attempts++;
  }
  if (poll.status !== "SUCCESS") {
    throw new Error(`Transaction ${sent.hash} ended with status ${poll.status}`);
  }
  const value = poll.returnValue ? scValToNative(poll.returnValue) : null;
  return { hash: sent.hash, ledger: poll.ledger, value };
}

async function getTokenBalance(viewerKeypair, accountPublicKey) {
  const bal = await simulateRead(viewerKeypair, tokenContract, "balance", [
    new Address(accountPublicKey).toScVal(),
  ]);
  return BigInt(bal);
}

function fmtXlm(stroops) {
  return (Number(stroops) / 1e7).toFixed(2);
}

async function main() {
  console.log("=================================================================");
  console.log("  ClearMux — Live Stellar Testnet (Protocol 30) E2E Proof Runner");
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

  // Private off-chain invoice data (NEVER published on-chain)
  const invoiceNumber = `INV-NG-2026-${Math.floor(1000 + Math.random() * 9000)}`;
  const buyerEntity = "LAGOS-AGRO-DISTRIBUTORS-LTD";
  const faceValueStroops = 100_0000000n; // 100.00 XLM
  const advanceAStroops = 95_0000000n; // 95.00 XLM (5% discount)
  const feeBpsA = 500;
  const dueDate = BigInt(Math.floor(Date.now() / 1000) + 30 * 86400);

  // Step 2: Protocol 25 BN254 Poseidon2 fingerprint
  console.log("2. Computing Protocol 25 BN254 Poseidon2 invoice fingerprint on Testnet...");
  const invRefHash = sha256(invoiceNumber);
  const buyerRefHash = sha256(buyerEntity);
  const fpBuf = await simulateRead(supplier, contract, "compute_invoice_fingerprint", [
    nativeToScVal(invRefHash, { type: "bytes" }),
    nativeToScVal(buyerRefHash, { type: "bytes" }),
    nativeToScVal(faceValueStroops, { type: "i128" }),
    nativeToScVal(dueDate, { type: "u64" }),
  ]);
  const fingerprintHex = Buffer.from(fpBuf).toString("hex");
  console.log(`   Private Invoice : ${invoiceNumber} (${fmtXlm(faceValueStroops)} XLM — kept OFF-CHAIN)`);
  console.log(`   Poseidon2 Hash  : 0x${fingerprintHex}\n`);

  // Step 3: Register invoice
  console.log("3. [Tx 1] Supplier registers Poseidon2 fingerprint on-chain...");
  const regTx = await invokeWrite(supplier, "register_invoice", [
    new Address(supplier.publicKey()).toScVal(),
    new Address(buyer.publicKey()).toScVal(),
    nativeToScVal(Buffer.from(fpBuf), { type: "bytes" }),
    nativeToScVal(dueDate, { type: "u64" }),
  ]);
  console.log(`   Tx Hash : ${regTx.hash}`);
  console.log(`   Link    : https://stellar.expert/explorer/testnet/tx/${regTx.hash}\n`);

  // Step 4: Buyer attests invoice
  console.log("4. [Tx 2] Buyer attests invoice authenticity on-chain...");
  const attTx = await invokeWrite(buyer, "attest_invoice", [
    new Address(buyer.publicKey()).toScVal(),
    nativeToScVal(Buffer.from(fpBuf), { type: "bytes" }),
  ]);
  console.log(`   Tx Hash : ${attTx.hash}`);
  console.log(`   Link    : https://stellar.expert/explorer/testnet/tx/${attTx.hash}\n`);

  // Step 5: Lender A computes salted Poseidon2 terms commitment & finances
  console.log("5. [Tx 3] Lender A finances invoice (95.00 XLM advance, private terms committed)...");
  const saltA = crypto.randomBytes(32);
  const termsABuf = await simulateRead(lenderA, contract, "compute_terms_commitment", [
    nativeToScVal(Buffer.from(fpBuf), { type: "bytes" }),
    nativeToScVal(advanceAStroops, { type: "i128" }),
    nativeToScVal(feeBpsA, { type: "u32" }),
    nativeToScVal(saltA, { type: "bytes" }),
  ]);
  const termsAHex = Buffer.from(termsABuf).toString("hex");

  const supplierBalBefore = await getTokenBalance(supplier, supplier.publicKey());
  const finTx = await invokeWrite(lenderA, "finance_invoice", [
    new Address(lenderA.publicKey()).toScVal(),
    nativeToScVal(Buffer.from(fpBuf), { type: "bytes" }),
    new Address(TOKEN_ID).toScVal(),
    nativeToScVal(advanceAStroops, { type: "i128" }),
    nativeToScVal(Buffer.from(termsABuf), { type: "bytes" }),
  ]);
  const supplierBalAfter = await getTokenBalance(supplier, supplier.publicKey());
  const muxId = BigInt(finTx.value.repayment_mux_id);
  const muxedContractW = encodeMuxedContractAddress(CONTRACT_ID, muxId);

  console.log(`   Tx Hash          : ${finTx.hash}`);
  console.log(`   Terms Commitment : 0x${termsAHex}`);
  console.log(`   Supplier Delta   : +${fmtXlm(supplierBalAfter - supplierBalBefore)} XLM`);
  console.log(`   Repayment Mux ID : ${muxId}`);
  console.log(`   Protocol 30 W... : ${muxedContractW}\n`);

  // Step 6: LIVE DOUBLE-FINANCING ATTACK by Lender B
  console.log("6. [Fraud Prevention] Lender B attempts to double-finance the SAME invoice...");
  const saltB = crypto.randomBytes(32);
  const termsBBuf = await simulateRead(lenderB, contract, "compute_terms_commitment", [
    nativeToScVal(Buffer.from(fpBuf), { type: "bytes" }),
    nativeToScVal(96_0000000n, { type: "i128" }),
    nativeToScVal(400, { type: "u32" }),
    nativeToScVal(saltB, { type: "bytes" }),
  ]);

  let blockedError = null;
  try {
    await simulateRead(lenderB, contract, "finance_invoice", [
      new Address(lenderB.publicKey()).toScVal(),
      nativeToScVal(Buffer.from(fpBuf), { type: "bytes" }),
      new Address(TOKEN_ID).toScVal(),
      nativeToScVal(96_0000000n, { type: "i128" }),
      nativeToScVal(Buffer.from(termsBBuf), { type: "bytes" }),
    ]);
    throw new Error("UNEXPECTED: Lender B was not blocked!");
  } catch (err) {
    blockedError = String(err.message || err);
    if (!blockedError.includes("Error(Contract, #4)")) {
      throw new Error(`Expected Error(Contract, #4) [AlreadyFinanced], got: ${blockedError}`);
    }
    console.log(`   BLOCKED ON-CHAIN : Error(Contract, #4) -> ClearMuxError::AlreadyFinanced`);
    console.log(`   Privacy Preserved: Lender B never saw Lender A's 95.00 XLM / 5% terms.\n`);
  }

  // Step 7: Buyer settles via Protocol 30 Muxed Contract Address (`W...`)
  console.log("7. [Tx 4] Buyer settles invoice via Protocol 30 W... Muxed Contract Address...");
  const lenderABalBeforeSettle = await getTokenBalance(lenderA, lenderA.publicKey());
  const settleTx = await invokeWrite(buyer, "settle_invoice", [
    new Address(buyer.publicKey()).toScVal(),
    Address.fromString(muxedContractW).toScVal(),
    new Address(TOKEN_ID).toScVal(),
    nativeToScVal(faceValueStroops, { type: "i128" }),
  ]);
  const lenderABalAfterSettle = await getTokenBalance(lenderA, lenderA.publicKey());
  console.log(`   Tx Hash        : ${settleTx.hash}`);
  console.log(`   Link           : https://stellar.expert/explorer/testnet/tx/${settleTx.hash}`);
  console.log(`   Lender A Delta : +${fmtXlm(lenderABalAfterSettle - lenderABalBeforeSettle)} XLM\n`);

  // Step 8: Read final on-chain stats
  const stats = await simulateRead(supplier, contract, "get_stats", []);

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
      feeBpsA,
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
      totalRegistered: Number(stats.total_registered),
      totalAttested: Number(stats.total_attested),
      totalFinanced: Number(stats.total_financed),
      totalSettled: Number(stats.total_settled),
    },
  };

  fs.writeFileSync(path.join(ROOT, "testnet-proof.json"), JSON.stringify(proof, null, 2));
  fs.mkdirSync(path.join(ROOT, "web", "src", "data"), { recursive: true });
  fs.writeFileSync(
    path.join(ROOT, "web", "src", "data", "testnet-proof.json"),
    JSON.stringify(proof, null, 2)
  );

  console.log("=================================================================");
  console.log("  ALL 4 LIVE TESTNET TXS + DOUBLE-FINANCE BLOCK VERIFIED!");
  console.log("  Saved proof artifact -> testnet-proof.json");
  console.log("=================================================================");
}

main().catch((err) => {
  console.error("Demo failed:", err);
  process.exit(1);
});
