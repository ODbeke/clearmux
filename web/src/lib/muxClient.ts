import { StrKey } from "@stellar/stellar-sdk";

export interface MuxByteBreakdown {
  muxedAddress: string;
  contractId: string;
  muxId: string;
  contractHashHex: string;
  muxIdHex: string;
}

export function encodeClientMuxedContract(
  contractId: string,
  muxIdInput: string | number
): MuxByteBreakdown {
  const trimmed = contractId.trim();
  if (!StrKey.isValidContract(trimmed)) {
    throw new Error("Base address must be a valid Stellar C... contract strkey");
  }
  const idBig = BigInt(muxIdInput);
  if (idBig <= 0n || idBig > 0xffff_ffff_ffff_ffffn) {
    throw new Error("mux_id must be a positive 64-bit integer");
  }

  const rawContract = StrKey.decodeContract(trimmed);
  const combined = new Uint8Array(40);
  combined.set(rawContract, 0);
  const view = new DataView(combined.buffer);
  view.setBigUint64(32, idBig, false);

  const muxedAddress = StrKey.encodeMuxedContract(Buffer.from(combined));
  return {
    muxedAddress,
    contractId: trimmed,
    muxId: idBig.toString(),
    contractHashHex: Array.from(rawContract)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join(""),
    muxIdHex: Array.from(combined.slice(32))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join(""),
  };
}

export function decodeClientMuxedContract(wAddress: string): MuxByteBreakdown {
  const trimmed = wAddress.trim();
  if (!StrKey.isValidMuxedContract(trimmed)) {
    throw new Error("Address must be a valid Protocol 30 W... muxed contract strkey");
  }
  const raw = StrKey.decodeMuxedContract(trimmed);
  const contractBytes = raw.slice(0, 32);
  const idBytes = raw.slice(32, 40);
  const view = new DataView(
    idBytes.buffer,
    idBytes.byteOffset,
    idBytes.byteLength
  );
  const idBig = view.getBigUint64(0, false);

  return {
    muxedAddress: trimmed,
    contractId: StrKey.encodeContract(Buffer.from(contractBytes)),
    muxId: idBig.toString(),
    contractHashHex: Array.from(contractBytes)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join(""),
    muxIdHex: Array.from(idBytes)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join(""),
  };
}
