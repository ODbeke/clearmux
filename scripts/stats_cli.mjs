import { CONTRACT_ID, RPC_URL, VIEWER_PUBLIC_KEY } from "./lib/constants.mjs";
import { clearMuxContract, simulateRead } from "./lib/soroban.mjs";

async function main() {
  const s = await simulateRead(VIEWER_PUBLIC_KEY, clearMuxContract, "get_stats", []);
  const vol = (Number(BigInt(s.total_volume_stroops ?? 0)) / 1e7).toFixed(2);
  console.log("ClearMux Live Protocol 30 Router Stats");
  console.log(`  RPC        : ${RPC_URL}`);
  console.log(`  Contract   : ${CONTRACT_ID}`);
  console.log(`  Opened     : ${Number(s.total_opened ?? 0)}`);
  console.log(`  Paid       : ${Number(s.total_paid ?? 0)}`);
  console.log(`  Cancelled  : ${Number(s.total_cancelled ?? 0)}`);
  console.log(`  Volume     : ${vol} XLM`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
