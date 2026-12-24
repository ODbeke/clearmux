import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { nativeToScVal } from "@stellar/stellar-sdk";
import { simulateContractRead } from "@/lib/stellar";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const invoiceNumber = String(body.invoiceNumber || "INV-001").trim();
    const buyerEntity = String(body.buyerEntity || "BUYER-CORP").trim();
    const faceValueStroops = BigInt(body.faceValueStroops || "1000000000");
    const dueDate = BigInt(body.dueDate || Math.floor(Date.now() / 1000) + 86400 * 30);

    const invHash = crypto.createHash("sha256").update(invoiceNumber).digest();
    const buyerHash = crypto.createHash("sha256").update(buyerEntity).digest();

    const fpBuf = await simulateContractRead("compute_invoice_fingerprint", [
      nativeToScVal(invHash, { type: "bytes" }),
      nativeToScVal(buyerHash, { type: "bytes" }),
      nativeToScVal(faceValueStroops, { type: "i128" }),
      nativeToScVal(dueDate, { type: "u64" }),
    ]);

    return NextResponse.json({
      fingerprint: `0x${Buffer.from(fpBuf).toString("hex")}`,
      invoiceRefSha256: `0x${invHash.toString("hex")}`,
      buyerRefSha256: `0x${buyerHash.toString("hex")}`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
