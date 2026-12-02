"use client";

import { useRef, useState, type DragEvent } from "react";
import { Upload, Check, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

// Vercel rejects serverless request bodies above ~4.5 MB.
const MAX_FILE_BYTES = 4 * 1024 * 1024;
const ACCEPTED_EXTENSIONS = [".pdf", ".docx", ".txt"];

type Status = "idle" | "reading" | "done" | "error";

interface FileDropzoneProps {
  label: string;
  description: string;
  onFileContent: (content: string) => void;
  onFileUpload: (file: File | null) => void;
  hasContent: boolean;
}

export function FileDropzone({
  label,
  description,
  onFileContent,
  onFileUpload,
  hasContent,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [fileName, setFileName] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  async function handleFile(file: File) {
    const lowerName = file.name.toLowerCase();
    setFileName(file.name);
    setErrorMessage("");

    if (!ACCEPTED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
      setStatus("error");
      setErrorMessage("Unsupported file type. Please upload a PDF, DOCX, or TXT file.");
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setStatus("error");
      setErrorMessage("File is larger than 4 MB. Please upload a smaller file or paste the text below.");
      return;
    }

    setStatus("reading");
    onFileUpload(file);

    try {
      let text = "";

      if (lowerName.endsWith(".txt")) {
        text = await file.text();
      } else {
        const formData = new FormData();
        formData.append("file", file);

        const res = await fetch("/api/extract-file", {
          method: "POST",
          body: formData,
        });
        const data = await res.json().catch(() => null);

        if (!res.ok) {
          throw new Error(data?.error || "Could not extract text from this file.");
        }
        text = typeof data?.text === "string" ? data.text : "";
      }

      if (!text.trim()) {
        throw new Error(
          "No readable text found (scanned PDFs aren't supported). Please paste the text below."
        );
      }

      onFileContent(text.trim());
      setStatus("done");
    } catch (error) {
      console.error("File extraction error:", error);
      onFileUpload(null);
      setStatus("error");
      setErrorMessage(
        error instanceof Error ? error.message : "Could not read this file. Please paste the text below."
      );
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && status !== "reading") handleFile(file);
  }

  const showSuccess = status === "done" && hasContent;
  // The drop area collapses ("morphs") into a compact file bar once a file is read.
  const compact = showSuccess || status === "reading";

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDragging) setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={cn(
        "relative overflow-hidden border transition-all duration-500 ease-[cubic-bezier(.2,.8,.2,1)]",
        compact
          ? "rounded-xl border-solid px-4 py-3"
          : "rounded-2xl border-2 border-dashed px-6 py-7",
        isDragging
          ? "scale-[1.015] border-marigold-deep bg-marigold-soft/60"
          : status === "error"
            ? "border-brick/60 bg-brick-soft/40"
            : showSuccess
              ? "border-moss/40 bg-moss-soft/50"
              : "border-rule bg-paper/60 hover:border-ink/40"
      )}
    >
      {status === "reading" && (
        <span className="sweep pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-marigold-soft/70" />
      )}

      <div
        className={cn(
          "relative flex gap-3 transition-all duration-500",
          compact ? "flex-row items-center text-left" : "flex-col items-center text-center"
        )}
      >
        <span
          className={cn(
            "flex shrink-0 items-center justify-center transition-all duration-500",
            compact ? "h-9 w-9 rounded-lg" : "morph-blob h-14 w-14",
            status === "error"
              ? "bg-brick-soft text-brick"
              : showSuccess
                ? "bg-moss text-sheet"
                : "bg-marigold-soft text-ink"
          )}
        >
          {status === "reading" ? (
            <Spinner className="h-4 w-4" />
          ) : status === "error" ? (
            <AlertCircle className="h-5 w-5" />
          ) : showSuccess ? (
            <Check className="h-4 w-4" strokeWidth={3} />
          ) : (
            <Upload className="h-5 w-5" />
          )}
        </span>

        <div className="min-w-0 flex-1">
          <p className={cn("truncate font-medium text-ink", !compact && "text-base")}>
            {status === "reading"
              ? `Reading ${fileName}…`
              : showSuccess
                ? fileName
                : label}
          </p>
          <p
            className={cn(
              "text-sm",
              status === "error" ? "text-brick" : "text-ink-3",
              compact && "font-mono text-xs"
            )}
          >
            {status === "error"
              ? errorMessage
              : showSuccess
                ? "Text extracted. Check it below."
                : description}
          </p>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_EXTENSIONS.join(",")}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            // Reset so choosing the same file again still fires onChange.
            e.target.value = "";
            if (file) handleFile(file);
          }}
        />

        <Button
          type="button"
          variant="outline"
          size={compact ? "sm" : "default"}
          disabled={status === "reading"}
          onClick={() => inputRef.current?.click()}
          className="rounded-full border-ink/20 bg-sheet"
        >
          {showSuccess ? "Replace" : status === "error" ? "Choose another file" : "Choose file"}
        </Button>
      </div>
    </div>
  );
}
