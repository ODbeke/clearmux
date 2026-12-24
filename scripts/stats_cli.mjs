import { CONTRACT_ID, RPC_URL, VIEWER_PUBLIC_KEY } from "./lib/constants.mjs";
import { clearMuxContract, simulateRead } from "./lib/soroban.mjs";

async function main() {
  const s = await simulateRead(VIEWER_PUBLIC_KEY, clearMuxContract, "get_stats", []);
  console.log("ClearMux Live Protocol 30 Registry Stats");
  console.log(`  RPC        : ${RPC_URL}`);
  console.log(`  Contract   : ${CONTRACT_ID}`);
  console.log(`  Registered : ${Number(s.total_registered ?? 0)}`);
  console.log(`  Attested   : ${Number(s.total_attested ?? 0)}`);
  console.log(`  Financed   : ${Number(s.total_financed ?? 0)}`);
  console.log(`  Settled    : ${Number(s.total_settled ?? 0)}`);
  console.log(`  Cancelled  : ${Number(s.total_cancelled ?? 0)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
