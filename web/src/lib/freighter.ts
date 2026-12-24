import type { WalletState } from "@/types/clearmux";

interface InjectedFreighter {
  isConnected?: () => Promise<boolean | { isConnected: boolean }>;
  requestAccess?: () => Promise<string | { address?: string; error?: string }>;
  getAddress?: () => Promise<{ address?: string } | string>;
  getPublicKey?: () => Promise<string>;
  getNetworkDetails?: () => Promise<{ network?: string }>;
}

declare global {
  interface Window {
    freighterApi?: InjectedFreighter;
    freighter?: InjectedFreighter;
  }
}

function getInjectedWallet(): InjectedFreighter | null {
  if (typeof window === "undefined") return null;
  return window.freighterApi || window.freighter || null;
}

export function hasBrowserStellarWallet(): boolean {
  return Boolean(getInjectedWallet());
}

export async function connectBrowserWallet(): Promise<WalletState> {
  const api = getInjectedWallet();
  if (!api) {
    throw new Error(
      "Varial / Freighter extension not detected. You can still run live Testnet proofs immediately using built-in ephemeral Friendbot accounts."
    );
  }

  let publicKey: string | null = null;
  if (api.requestAccess) {
    const res = await api.requestAccess();
    if (typeof res === "string") publicKey = res;
    else if (res && typeof res === "object") {
      if (res.error) throw new Error(res.error);
      publicKey = res.address || null;
    }
  } else if (api.getAddress) {
    const res = await api.getAddress();
    publicKey = typeof res === "string" ? res : res?.address || null;
  } else if (api.getPublicKey) {
    publicKey = await api.getPublicKey();
  }

  if (!publicKey) {
    throw new Error("Wallet did not return a Stellar G... address");
  }

  let network = "TESTNET";
  if (api.getNetworkDetails) {
    const net = await api.getNetworkDetails().catch(() => null);
    if (net?.network) network = net.network;
  }

  return {
    connected: true,
    publicKey,
    network,
    providerName: "Varial / Freighter",
  };
}
