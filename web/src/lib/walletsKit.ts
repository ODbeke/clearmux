import {
  Address,
  Contract,
  Networks as SdkNetworks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";
import { encodeClientMuxedContract } from "@/lib/muxClient";
import type { WalletState } from "@/types/clearmux";

let initialized = false;

async function loadKit() {
  if (typeof window === "undefined") {
    throw new Error("Wallet kit requires a browser environment");
  }
  const [{ StellarWalletsKit }, { Networks }, { defaultModules }] =
    await Promise.all([
      import("@creit.tech/stellar-wallets-kit"),
      import("@creit.tech/stellar-wallets-kit/types"),
      import("@creit.tech/stellar-wallets-kit/modules/utils"),
    ]);

  if (!initialized) {
    StellarWalletsKit.init({
      network: Networks.TESTNET,
      modules: defaultModules(),
    });
    initialized = true;
  }
  return { StellarWalletsKit };
}

export async function openStellarWalletsModal(): Promise<WalletState> {
  const { StellarWalletsKit } = await loadKit();
  const { address } = await StellarWalletsKit.authModal();
  if (!address) {
    throw new Error("No wallet address selected");
  }
  return { connected: true, publicKey: address };
}

export async function disconnectStellarWallet(): Promise<void> {
  const { StellarWalletsKit } = await loadKit();
  await StellarWalletsKit.disconnect().catch(() => {});
}

export async function signOpenRouteWithWallet(params: {
  contractId: string;
  rpcUrl: string;
  tokenId: string;
  merchantAddress: string;
  amountStroops: string;
  splitCommitmentHex: string;
  expiresAtUnix: number;
}): Promise<{ hash: string; muxId: number; muxedAddress: string; explorerUrl: string }> {
  const { StellarWalletsKit } = await loadKit();
  const server = new rpc.Server(params.rpcUrl);
  const contract = new Contract(params.contractId);
  const account = await server.getAccount(params.merchantAddress);

  const cleanHex = params.splitCommitmentHex.replace(/^0x/i, "");
  const commBytes = Uint8Array.from(
    cleanHex.match(/.{1,2}/g)!.map((b) => parseInt(b, 16))
  );

  const rawTx = new TransactionBuilder(account, {
    fee: "100000",
    networkPassphrase: SdkNetworks.TESTNET,
  })
    .addOperation(
      contract.call(
        "open_route",
        new Address(params.merchantAddress).toScVal(),
        new Address(params.tokenId).toScVal(),
        nativeToScVal(BigInt(params.amountStroops), { type: "i128" }),
        nativeToScVal(Buffer.from(commBytes), { type: "bytes" }),
        nativeToScVal(0n, { type: "i128" }),
        nativeToScVal(BigInt(params.expiresAtUnix), { type: "u64" })
      )
    )
    .setTimeout(60)
    .build();

  const prepared = await server.prepareTransaction(rawTx);
  const { signedTxXdr } = await StellarWalletsKit.signTransaction(
    prepared.toXDR(),
    {
      networkPassphrase: SdkNetworks.TESTNET,
      address: params.merchantAddress,
    }
  );

  const signedTx = TransactionBuilder.fromXDR(signedTxXdr, SdkNetworks.TESTNET);
  const sent = await server.sendTransaction(signedTx);
  if (sent.status === "ERROR") {
    throw new Error("Transaction rejected by Soroban RPC");
  }

  let poll = await server.getTransaction(sent.hash);
  let attempts = 0;
  while (poll.status === "NOT_FOUND" && attempts < 25) {
    await new Promise((r) => setTimeout(r, 1500));
    poll = await server.getTransaction(sent.hash);
    attempts++;
  }
  if (poll.status !== "SUCCESS") {
    throw new Error(`Transaction ended with ${poll.status}`);
  }

  const val = poll.returnValue ? scValToNative(poll.returnValue) : null;
  const muxId = Number(val?.mux_id ?? 100001);
  const encoded = encodeClientMuxedContract(params.contractId, muxId);

  return {
    hash: sent.hash,
    muxId,
    muxedAddress: encoded.muxedAddress,
    explorerUrl: `https://stellar.expert/explorer/testnet/tx/${sent.hash}`,
  };
}
