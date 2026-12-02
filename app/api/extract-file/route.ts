import { NextResponse } from "next/server";
// Must load before "pdf-parse": it installs the DOMMatrix/ImageData/Path2D globals that
// pdf.js needs on serverless Node (Vercel) and statically pulls in the pdf.js worker,
// so both get included in the deployment.
import { CanvasFactory } from "pdf-parse/worker";
import { PDFParse } from "pdf-parse";
import mammoth from "mammoth";

export const runtime = "nodejs";

const MAX_FILE_BYTES = 4 * 1024 * 1024;

export async function POST(req: Request) {
  let file: FormDataEntryValue | null;
  try {
    const formData = await req.formData();
    file = formData.get("file");
  } catch {
    return NextResponse.json({ error: "Invalid upload" }, { status: 400 });
  }

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
  }

  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json({ error: "File is larger than 4 MB" }, { status: 413 });
  }

  const name = file.name.toLowerCase();
  const buffer = Buffer.from(await file.arrayBuffer());

  try {
    let text = "";

    if (name.endsWith(".pdf")) {
      const parser = new PDFParse({ data: new Uint8Array(buffer), CanvasFactory });
      try {
        const result = await parser.getText();
        text = result.text;
      } finally {
        await parser.destroy();
      }
    } else if (name.endsWith(".docx")) {
      const result = await mammoth.extractRawText({ buffer });
      text = result.value;
    } else if (name.endsWith(".txt")) {
      text = buffer.toString("utf-8");
    } else {
      return NextResponse.json(
        { error: "Unsupported file type. Please upload a PDF, DOCX, or TXT file." },
        { status: 400 }
      );
    }

    // pdf-parse inserts "-- 1 of 3 --" page markers; they add noise to the profile.
    text = text.replace(/^\s*-- \d+ of \d+ --\s*$/gm, "").replace(/\n{3,}/g, "\n\n").trim();

    return NextResponse.json({ text });
  } catch (error) {
    console.error("Extract file error:", error instanceof Error ? error.message : error);
    return NextResponse.json(
      { error: "Could not read this file. It may be corrupted or password-protected." },
      { status: 422 }
    );
  }
}
