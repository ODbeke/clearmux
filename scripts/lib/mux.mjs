import { StrKey } from "@stellar/stellar-sdk";

export function encodeMuxedContractAddress(contractId, muxId) {
  if (!StrKey.isValidContract(contractId)) {
    throw new Error(`Invalid contract C... strkey: ${contractId}`);
  }
  const big = BigInt(muxId);
  if (big <= 0n) {
    throw new Error(`muxId must be > 0, got ${muxId}`);
  }
  const raw = Buffer.from(StrKey.decodeContract(contractId));
  const idBuf = Buffer.alloc(8);
  idBuf.writeBigUInt64BE(big);
  return StrKey.encodeMuxedContract(Buffer.concat([raw, idBuf]));
}

export function decodeMuxedContractAddress(wAddr) {
  if (!StrKey.isValidMuxedContract(wAddr)) {
    throw new Error(`Invalid Protocol 30 W... strkey: ${wAddr}`);
  }
  const decoded = Buffer.from(StrKey.decodeMuxedContract(wAddr));
  return {
    contractId: StrKey.encodeContract(decoded.subarray(0, 32)),
    muxId: Number(decoded.readBigUInt64BE(32)),
    contractHashHex: decoded.subarray(0, 32).toString("hex"),
    muxIdHex: decoded.subarray(32, 40).toString("hex"),
  };
}
