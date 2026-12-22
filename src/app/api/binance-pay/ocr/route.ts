import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/security/auth-guard";
import { BINANCE_FRIENDLY_MESSAGES } from "@/lib/adapters/binance-pay";

function extractBinanceFields(rawText: string) {
  const txMatch =
    rawText.match(/(?:Order\s*ID|Transaction\s*ID|ID\s*de\s*orden|Ref(?:erencia)?)\s*[:#]?\s*([A-Za-z0-9_-]{8,40})/i) ??
    rawText.match(/\b(\d{16,24})\b/);

  const amountMatch = rawText.match(/(\d+(?:[.,]\d{1,4})?)\s*(USDT|USD)/i);
  const dateMatch = rawText.match(/(\d{4}[-/]\d{2}[-/]\d{2}(?:\s+\d{2}:\d{2}(?::\d{2})?)?)/);

  return {
    transactionId: txMatch?.[1] ?? null,
    amount: amountMatch ? Number(amountMatch[1].replace(",", ".")) : null,
    currency: amountMatch ? amountMatch[2].toUpperCase() : null,
    detectedDate: dateMatch?.[1] ?? null,
  };
}

export async function POST(request: Request) {
  const authCtx = await getAuthContext();
  if (!authCtx) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  try {
    const contentType = request.headers.get("content-type") ?? "";
    let extractedText = "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json(
          { ok: false, code: "OCR_UNREADABLE", userMessage: BINANCE_FRIENDLY_MESSAGES.OCR_UNREADABLE },
          { status: 400 }
        );
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker("eng+spa");
      try {
        const result = await worker.recognize(buffer);
        extractedText = result.data.text ?? "";
      } finally {
        await worker.terminate();
      }
    } else {
      const body = (await request.json()) as { rawText?: string };
      extractedText = body.rawText ?? "";
    }

    const parsed = extractBinanceFields(extractedText);
    if (!parsed.transactionId) {
      return NextResponse.json(
        {
          ok: false,
          code: "OCR_UNREADABLE",
          userMessage: BINANCE_FRIENDLY_MESSAGES.OCR_UNREADABLE,
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      ok: true,
      ...parsed,
    });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        code: "OCR_UNREADABLE",
        userMessage: BINANCE_FRIENDLY_MESSAGES.OCR_UNREADABLE,
      },
      { status: 422 }
    );
  }
}
