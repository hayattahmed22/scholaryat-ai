"use client";

import { useRef, useState, type DragEvent } from "react";
import { Upload, CheckCircle, AlertCircle } from "lucide-react";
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

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDragging) setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={cn(
        "rounded-2xl border-2 border-dashed p-6 text-center transition-colors",
        isDragging
          ? "border-blue-500 bg-blue-100/60"
          : status === "error"
            ? "border-red-300 bg-red-50/50"
            : "border-blue-300 bg-blue-50/50"
      )}
    >
      <div className="flex flex-col items-center gap-3">
        {status === "reading" ? (
          <Spinner className="h-10 w-10 text-blue-600" />
        ) : status === "error" ? (
          <AlertCircle className="h-10 w-10 text-red-500" />
        ) : showSuccess ? (
          <CheckCircle className="h-10 w-10 text-blue-600" />
        ) : (
          <Upload className="h-10 w-10 text-blue-600" />
        )}

        <div>
          <p className="font-semibold text-foreground">
            {status === "reading"
              ? `Reading ${fileName}...`
              : showSuccess
                ? `${fileName} uploaded`
                : label}
          </p>
          <p className={cn("text-sm", status === "error" ? "text-red-600" : "text-muted-foreground")}>
            {status === "error" ? errorMessage : description}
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
          disabled={status === "reading"}
          onClick={() => inputRef.current?.click()}
        >
          {showSuccess || status === "error" ? "Choose another file" : "Choose file"}
        </Button>
      </div>
    </div>
  );
}
