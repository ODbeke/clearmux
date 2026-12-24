import { StrKey } from "@stellar/stellar-sdk";

export function encodeMuxedContract(contractId, muxId) {
  if (!StrKey.isValidContract(contractId)) {
    throw new Error(`Invalid base contract C... address: ${contractId}`);
  }
  const idBig = BigInt(muxId);
  if (idBig <= 0n || idBig > 0xffff_ffff_ffff_ffffn) {
    throw new Error(`muxId must be a positive 64-bit integer, got: ${muxId}`);
  }
  const rawContract = Buffer.from(StrKey.decodeContract(contractId));
  const idBuf = Buffer.alloc(8);
  idBuf.writeBigUInt64BE(idBig);
  return StrKey.encodeMuxedContract(Buffer.concat([rawContract, idBuf]));
}

export function decodeMuxedContract(wAddress) {
  if (!StrKey.isValidMuxedContract(wAddress)) {
    throw new Error(`Invalid Protocol 30 W... muxed contract address: ${wAddress}`);
  }
  const payload = Buffer.from(StrKey.decodeMuxedContract(wAddress));
  const contractBytes = payload.subarray(0, 32);
  const muxIdBytes = payload.subarray(32, 40);
  return {
    muxedAddress: wAddress,
    contractId: StrKey.encodeContract(contractBytes),
    muxId: Number(muxIdBytes.readBigUInt64BE(0)),
    muxIdBigInt: muxIdBytes.readBigUInt64BE(0).toString(),
    contractHashHex: contractBytes.toString("hex"),
    muxIdHex: muxIdBytes.toString("hex"),
  };
}
