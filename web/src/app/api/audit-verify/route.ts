import { NextRequest, NextResponse } from "next/server";
import { nativeToScVal } from "@stellar/stellar-sdk";
import { simulateContractRead } from "@/lib/stellar";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const fpClean = String(body.fingerprintHex || "").replace(/^0x/i, "").trim();
    const saltClean = String(body.saltHex || "").replace(/^0x/i, "").trim();
    const advanceStroops = BigInt(body.advanceStroops || "0");
    const feeBps = Number(body.feeBps ?? 0);

    if (!/^[0-9a-fA-F]{64}$/.test(fpClean) || !/^[0-9a-fA-F]{64}$/.test(saltClean)) {
      return NextResponse.json(
        { error: "fingerprintHex and saltHex must be 32-byte (64-char) hex digests" },
        { status: 400 }
      );
    }
    if (advanceStroops <= 0n) {
      return NextResponse.json(
        { error: "advanceStroops must be positive" },
        { status: 400 }
      );
    }

    const [verified, recomputedBuf] = await Promise.all([
      simulateContractRead("verify_terms_commitment", [
        nativeToScVal(Buffer.from(fpClean, "hex"), { type: "bytes" }),
        nativeToScVal(advanceStroops, { type: "i128" }),
        nativeToScVal(feeBps, { type: "u32" }),
        nativeToScVal(Buffer.from(saltClean, "hex"), { type: "bytes" }),
      ]),
      simulateContractRead("compute_terms_commitment", [
        nativeToScVal(Buffer.from(fpClean, "hex"), { type: "bytes" }),
        nativeToScVal(advanceStroops, { type: "i128" }),
        nativeToScVal(feeBps, { type: "u32" }),
        nativeToScVal(Buffer.from(saltClean, "hex"), { type: "bytes" }),
      ]),
    ]);

    return NextResponse.json({
      verified: Boolean(verified),
      recomputedCommitment: `0x${Buffer.from(recomputedBuf).toString("hex")}`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
