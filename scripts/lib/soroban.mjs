import {
  Address,
  Contract,
  Networks,
  TransactionBuilder,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";
import { CONTRACT_ID, RPC_URL, TOKEN_ID } from "./constants.mjs";

export const server = new rpc.Server(RPC_URL);
export const clearMuxContract = new Contract(CONTRACT_ID);
export const tokenContract = new Contract(TOKEN_ID);

export async function fundAccount(publicKey, label = "Account") {
  const endpoints = [
    `https://horizon-testnet.stellar.org/friendbot?addr=${encodeURIComponent(publicKey)}`,
    `https://friendbot.stellar.org?addr=${encodeURIComponent(publicKey)}`,
  ];
  let lastErr;
  for (let attempt = 1; attempt <= 3; attempt++) {
    for (const url of endpoints) {
      try {
        const res = await fetch(url);
        if (res.ok) {
          await res.json();
          return;
        }
        lastErr = new Error(`HTTP ${res.status} from ${url}`);
      } catch (err) {
        lastErr = err;
      }
    }
    await new Promise((r) => setTimeout(r, 700 * attempt));
  }
  throw new Error(`Friendbot failed for ${label} (${publicKey}): ${lastErr}`);
}

export async function simulateRead(sourcePublicKey, targetContract, method, args = []) {
  const account = await server.getAccount(sourcePublicKey);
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

export async function invokeWrite(signerKeypair, method, args = []) {
  const account = await server.getAccount(signerKeypair.publicKey());
  const rawTx = new TransactionBuilder(account, {
    fee: "100000",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(clearMuxContract.call(method, ...args))
    .setTimeout(60)
    .build();

  const prepared = await server.prepareTransaction(rawTx);
  prepared.sign(signerKeypair);

  const sent = await server.sendTransaction(prepared);
  if (sent.status === "ERROR") {
    throw new Error(
      `sendTransaction failed for ${method}: ${JSON.stringify(sent.errorResult)}`
    );
  }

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

export async function getTokenBalance(viewerPublicKey, accountPublicKey) {
  const bal = await simulateRead(viewerPublicKey, tokenContract, "balance", [
    new Address(accountPublicKey).toScVal(),
  ]);
  return BigInt(bal);
}
