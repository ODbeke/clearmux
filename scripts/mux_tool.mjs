import { CONTRACT_ID } from "./lib/constants.mjs";
import { decodeMuxedContractAddress, encodeMuxedContractAddress } from "./lib/mux.mjs";

const [cmd, arg1, arg2] = process.argv.slice(2);

if (cmd === "encode") {
  const muxId = arg2 ? arg2 : arg1;
  const cid = arg2 ? arg1 : CONTRACT_ID;
  if (!muxId) {
    console.error("Usage: npm run mux -- encode [contractId] <muxId>");
    process.exit(1);
  }
  const w = encodeMuxedContractAddress(cid, muxId);
  console.log(JSON.stringify({ contractId: cid, muxId: Number(muxId), muxedAddress: w }, null, 2));
} else if (cmd === "decode") {
  if (!arg1) {
    console.error("Usage: npm run mux -- decode <W...>");
    process.exit(1);
  }
  console.log(JSON.stringify(decodeMuxedContractAddress(arg1), null, 2));
} else {
  console.log("ClearMux Protocol 30 CAP-0084 Muxed Contract CLI");
  console.log("  npm run mux -- encode <muxId>");
  console.log("  npm run mux -- decode <W...>");
}
