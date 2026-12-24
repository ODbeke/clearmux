import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { Address, nativeToScVal } from "@stellar/stellar-sdk";
import { simulateContractRead } from "@/lib/stellar";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const primary = String(body.primaryRecipient || "").trim();
    const feeRec = String(body.feeRecipient || primary).trim();
    const feeBps = Math.min(Math.max(Number(body.feeBps ?? 1500), 0), 10000);
    const salt = crypto.randomBytes(32);

    const commBuf = await simulateContractRead("compute_split_commitment", [
      new Address(primary).toScVal(),
      new Address(feeRec).toScVal(),
      nativeToScVal(feeBps, { type: "u32" }),
      nativeToScVal(salt, { type: "bytes" }),
    ]);

    return NextResponse.json({
      splitCommitment: `0x${Buffer.from(commBuf).toString("hex")}`,
      saltHex: `0x${salt.toString("hex")}`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
