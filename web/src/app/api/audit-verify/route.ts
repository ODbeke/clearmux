import { NextRequest, NextResponse } from "next/server";
import { Address, nativeToScVal } from "@stellar/stellar-sdk";
import { simulateContractRead } from "@/lib/stellar";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const muxId = Number(body.muxId);
    const primary = String(body.primaryRecipient || "").trim();
    const feeRec = String(body.feeRecipient || "").trim();
    const feeBps = Number(body.feeBps ?? 0);
    const saltClean = String(body.saltHex || "").replace(/^0x/i, "").trim();

    if (!muxId || !/^[0-9a-fA-F]{64}$/.test(saltClean)) {
      return NextResponse.json(
        { error: "Valid muxId and 64-hex receipt salt are required" },
        { status: 400 }
      );
    }

    const [verified, recomputedBuf] = await Promise.all([
      simulateContractRead("verify_split_commitment", [
        nativeToScVal(BigInt(muxId), { type: "u64" }),
        new Address(primary).toScVal(),
        new Address(feeRec).toScVal(),
        nativeToScVal(feeBps, { type: "u32" }),
        nativeToScVal(Buffer.from(saltClean, "hex"), { type: "bytes" }),
      ]),
      simulateContractRead("compute_split_commitment", [
        new Address(primary).toScVal(),
        new Address(feeRec).toScVal(),
        nativeToScVal(feeBps, { type: "u32" }),
        nativeToScVal(Buffer.from(saltClean, "hex"), { type: "bytes" }),
      ]),
    ]);

    return NextResponse.json({
      verified: Boolean(verified),
      testedFeeBps: feeBps,
      recomputedCommitment: `0x${Buffer.from(recomputedBuf).toString("hex")}`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
