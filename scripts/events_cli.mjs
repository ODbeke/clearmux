import { scValToNative } from "@stellar/stellar-sdk";
import { CONTRACT_ID } from "./lib/constants.mjs";
import { server } from "./lib/soroban.mjs";

function fmtTopicVal(v) {
  const native = scValToNative(v);
  if (native instanceof Uint8Array || Buffer.isBuffer(native)) {
    return `0x${Buffer.from(native).toString("hex")}`;
  }
  return String(native);
}

async function main() {
  const latest = await server.getLatestLedger();
  const startLedger = Math.max(1, latest.sequence - 5000);
  const res = await server.getEvents({
    startLedger,
    filters: [{ type: "contract", contractIds: [CONTRACT_ID] }],
    limit: 20,
  });

  console.log(`ClearMux Soroban RPC Event Stream (${CONTRACT_ID})`);
  console.log(`Scanned ledgers ${startLedger}..${latest.sequence} -> ${res.events.length} event(s)\n`);

  for (const ev of res.events) {
    const topics = ev.topic.map(fmtTopicVal);
    const data = scValToNative(ev.value);
    const cleanData = {};
    if (data && typeof data === "object") {
      for (const [k, val] of Object.entries(data)) {
        cleanData[k] =
          val instanceof Uint8Array || Buffer.isBuffer(val)
            ? `0x${Buffer.from(val).toString("hex")}`
            : typeof val === "bigint"
              ? val.toString()
              : val;
      }
    }
    console.log(
      JSON.stringify(
        {
          ledger: ev.ledger,
          txHash: ev.txHash,
          eventName: topics[0] || "contract_event",
          fingerprint: topics[1] || null,
          payload: cleanData,
        },
        null,
        2
      )
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
