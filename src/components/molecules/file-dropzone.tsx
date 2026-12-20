"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  UploadCloud,
  X,
} from "lucide-react";
import {
  ALLOWED_DOCUMENT_MIME_TYPES,
  MAX_DOCUMENT_SIZE_BYTES,
  compressImageForUpload,
  isCompressibleImageMimeType,
  validateDocumentFile,
} from "@/lib/image-compression";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface FileDropzoneProps {
  id?: string;
  label: string;
  description?: string;
  value?: File | null;
  existingFileName?: string | null;
  onFileSelect: (file: File | null) => void;
  onError?: (message: string | null) => void;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
}

const ACCEPT_ATTR = ALLOWED_DOCUMENT_MIME_TYPES.join(",");

function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Molekul FileDropzone untuk unggah berkas SPMB (JPG, PNG, PDF maks. 2 MB)
 * dengan kompresi gambar otomatis di sisi client sebelum dikirim ke server.
 */
export function FileDropzone({
  id,
  label,
  description = "Format JPG, PNG, atau PDF. Maksimal 2 MB.",
  value = null,
  existingFileName,
  onFileSelect,
  onError,
  error,
  required = false,
  disabled = false,
  className,
}: FileDropzoneProps) {
  const inputId = React.useId();
  const resolvedId = id ?? inputId;
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  const [isDragging, setIsDragging] = React.useState(false);
  const [isCompressing, setIsCompressing] = React.useState(false);
  const [compressionProgress, setCompressionProgress] = React.useState(0);
  const [localError, setLocalError] = React.useState<string | null>(null);
  const [originalSize, setOriginalSize] = React.useState<number | null>(null);

  const displayError = localError ?? error;

  const setValidationError = React.useCallback(
    (message: string | null) => {
      setLocalError(message);
      onError?.(message);
    },
    [onError]
  );

  const processFile = React.useCallback(
    async (rawFile: File) => {
      if (disabled || isCompressing) {
        return;
      }

      setValidationError(null);

      // Validasi MIME type terlebih dahulu sebelum kompresi
      if (
        !(ALLOWED_DOCUMENT_MIME_TYPES as readonly string[]).includes(
          rawFile.type
        )
      ) {
        setValidationError(
          "Format file tidak didukung. Gunakan JPG, PNG, atau PDF."
        );
        return;
      }

      // PDF tidak dikompres, langsung validasi batas 2 MB
      if (!isCompressibleImageMimeType(rawFile.type)) {
        const validation = validateDocumentFile(rawFile);
        if (!validation.valid) {
          setValidationError(validation.error ?? "File tidak valid.");
          return;
        }
        setOriginalSize(rawFile.size);
        onFileSelect(rawFile);
        return;
      }

      // Untuk gambar JPEG/PNG, kompres terlebih dahulu (sangat membantu foto kamera HP > 2 MB)
      try {
        setIsCompressing(true);
        setCompressionProgress(0);
        setOriginalSize(rawFile.size);

        const compressedFile = await compressImageForUpload(rawFile, {
          onProgress: (progress) => setCompressionProgress(progress),
        });

        const validation = validateDocumentFile(compressedFile);
        if (!validation.valid) {
          setValidationError(
            validation.error ??
              `Ukuran file melebihi batas maksimal ${formatFileSize(MAX_DOCUMENT_SIZE_BYTES)}.`
          );
          return;
        }

        onFileSelect(compressedFile);
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : "Gagal memproses gambar. Silakan pilih file lain.";
        setValidationError(message);
        onFileSelect(null);
      } finally {
        setIsCompressing(false);
        setCompressionProgress(0);
      }
    },
    [disabled, isCompressing, onFileSelect, setValidationError]
  );

  const handleInputChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const selected = event.target.files?.[0];
    if (selected) {
      await processFile(selected);
    }
    // Reset input value agar file yang sama dapat dipilih ulang setelah dihapus
    event.target.value = "";
  };

  const handleDrop = async (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);

    if (disabled || isCompressing) {
      return;
    }

    const droppedFile = event.dataTransfer.files?.[0];
    if (droppedFile) {
      await processFile(droppedFile);
    }
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!disabled && !isCompressing) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  };

  const handleClear = () => {
    setOriginalSize(null);
    setValidationError(null);
    onFileSelect(null);
  };

  const openFilePicker = () => {
    if (!disabled && !isCompressing) {
      inputRef.current?.click();
    }
  };

  const isPdf = value?.type === "application/pdf";

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={resolvedId}
          className="text-sm font-medium text-foreground"
        >
          {label}
          {required && <span className="ml-1 text-destructive">*</span>}
        </label>

        {value && (
          <Badge variant="outline" className="text-[11px] font-normal">
            Siap diunggah
          </Badge>
        )}
      </div>

      <input
        ref={inputRef}
        id={resolvedId}
        type="file"
        accept={ACCEPT_ATTR}
        disabled={disabled || isCompressing}
        onChange={handleInputChange}
        className="sr-only"
      />

      {isCompressing ? (
        <div className="flex items-center gap-3 rounded-xl border border-primary/40 bg-primary/5 p-4">
          <Loader2 className="size-5 shrink-0 animate-spin text-primary" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-medium text-foreground">
              <span>Mengompres gambar agar cepat diunggah...</span>
              <span>{Math.round(compressionProgress)}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-primary transition-all duration-150"
                style={{ width: `${Math.min(100, Math.max(5, compressionProgress))}%` }}
              />
            </div>
          </div>
        </div>
      ) : value ? (
        <div
          className={cn(
            "flex items-center justify-between gap-3 rounded-xl border bg-card p-3.5 shadow-xs",
            displayError ? "border-destructive" : "border-primary/40"
          )}
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              {isPdf ? (
                <FileText className="size-5" />
              ) : (
                <ImageIcon className="size-5" />
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">
                {value.name}
              </p>
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span>{formatFileSize(value.size)}</span>
                {originalSize !== null && originalSize > value.size && (
                  <span className="inline-flex items-center gap-1 text-primary">
                    <CheckCircle2 className="size-3" />
                    Dikompres dari {formatFileSize(originalSize)}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={openFilePicker}
              disabled={disabled}
              title="Ganti file"
              aria-label={`Ganti file ${label}`}
            >
              <RefreshCw className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={handleClear}
              disabled={disabled}
              title="Hapus file"
              aria-label={`Hapus file ${label}`}
              className="text-muted-foreground hover:text-destructive"
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          onClick={openFilePicker}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              openFilePicker();
            }
          }}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          aria-disabled={disabled}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isDragging
              ? "border-primary bg-primary/5"
              : displayError
                ? "border-destructive/70 bg-destructive/5"
                : "border-border bg-card hover:border-primary/60 hover:bg-muted/40",
            disabled && "cursor-not-allowed opacity-60"
          )}
        >
          <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <UploadCloud className="size-5 text-primary" />
          </div>

          <div className="space-y-1">
            <p className="text-sm font-medium text-foreground">
              <span className="text-primary underline-offset-2 hover:underline">
                Pilih file
              </span>{" "}
              atau seret ke area ini
            </p>
            <p className="text-xs text-muted-foreground">{description}</p>
          </div>

          {existingFileName && (
            <div className="mt-1 rounded-md bg-muted px-2.5 py-1 text-xs text-muted-foreground">
              File tersimpan saat ini:{" "}
              <span className="font-medium text-foreground">
                {existingFileName}
              </span>
            </div>
          )}
        </div>
      )}

      {displayError && (
        <p className="flex items-center gap-1.5 text-xs text-destructive">
          <AlertCircle className="size-3.5 shrink-0" />
          <span>{displayError}</span>
        </p>
      )}
    </div>
  );
}
