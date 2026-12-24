import {
  Address,
  Contract,
  Networks as SdkNetworks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
} from "@stellar/stellar-sdk";
import type { WalletState } from "@/types/clearmux";

let initialized = false;

async function loadKit() {
  if (typeof window === "undefined") {
    throw new Error("Stellar Wallets Kit can only be loaded in the browser");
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

  return { StellarWalletsKit, Networks };
}

export async function openStellarWalletsModal(): Promise<WalletState> {
  const { StellarWalletsKit } = await loadKit();
  const { address } = await StellarWalletsKit.authModal();
  if (!address) {
    throw new Error("No Stellar address selected");
  }
  return {
    connected: true,
    publicKey: address,
    network: "TESTNET",
    providerName: "Stellar Wallets Kit",
  };
}

export async function disconnectStellarWallet(): Promise<void> {
  const { StellarWalletsKit } = await loadKit();
  await StellarWalletsKit.disconnect().catch(() => {});
}

export async function signAndRegisterInvoiceWithWallet(params: {
  contractId: string;
  rpcUrl: string;
  supplierAddress: string;
  buyerAddress: string;
  fingerprintHex: string;
  dueDateUnix: number;
}): Promise<{ hash: string; explorerUrl: string }> {
  const { StellarWalletsKit } = await loadKit();
  const server = new rpc.Server(params.rpcUrl);
  const contract = new Contract(params.contractId);

  const account = await server.getAccount(params.supplierAddress);
  const cleanFp = params.fingerprintHex.replace(/^0x/i, "");
  const fpBytes = Uint8Array.from(
    cleanFp.match(/.{1,2}/g)!.map((b) => parseInt(b, 16))
  );

  const rawTx = new TransactionBuilder(account, {
    fee: "100000",
    networkPassphrase: SdkNetworks.TESTNET,
  })
    .addOperation(
      contract.call(
        "register_invoice",
        new Address(params.supplierAddress).toScVal(),
        new Address(params.buyerAddress).toScVal(),
        nativeToScVal(Buffer.from(fpBytes), { type: "bytes" }),
        nativeToScVal(BigInt(params.dueDateUnix), { type: "u64" })
      )
    )
    .setTimeout(60)
    .build();

  const prepared = await server.prepareTransaction(rawTx);
  const { signedTxXdr } = await StellarWalletsKit.signTransaction(
    prepared.toXDR(),
    {
      networkPassphrase: SdkNetworks.TESTNET,
      address: params.supplierAddress,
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
    throw new Error(`Transaction ended with status ${poll.status}`);
  }

  return {
    hash: sent.hash,
    explorerUrl: `https://stellar.expert/explorer/testnet/tx/${sent.hash}`,
  };
}
