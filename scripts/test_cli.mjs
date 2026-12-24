import assert from "node:assert/strict";
import test from "node:test";
import { CONTRACT_ID } from "./lib/constants.mjs";
import { decodeMuxedContractAddress, encodeMuxedContractAddress } from "./lib/mux.mjs";

test("CAP-0084 W... codec roundtrips sequential mux IDs accurately", () => {
  for (const id of [1, 100001, 999999, 4294967296]) {
    const w = encodeMuxedContractAddress(CONTRACT_ID, id);
    assert.ok(w.startsWith("W"));
    const d = decodeMuxedContractAddress(w);
    assert.equal(d.contractId, CONTRACT_ID);
    assert.equal(d.muxId, id);
    assert.equal(d.contractHashHex.length, 64);
    assert.equal(d.muxIdHex.length, 16);
  }
});

test("CAP-0084 W... codec rejects non-positive muxId and non-W strkeys", () => {
  assert.throws(() => encodeMuxedContractAddress(CONTRACT_ID, 0));
  assert.throws(() => decodeMuxedContractAddress(CONTRACT_ID));
});
