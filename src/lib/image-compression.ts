"use client";

import imageCompression, { type Options } from "browser-image-compression";

export const MAX_DOCUMENT_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_DOCUMENT_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "application/pdf",
] as const;

export type AllowedDocumentMimeType =
  (typeof ALLOWED_DOCUMENT_MIME_TYPES)[number];

export interface CompressImageOptions {
  /** Target ukuran maksimal hasil kompresi dalam MB (default: 0.8 MB agar cepat dari HP). */
  maxSizeMB?: number;
  /** Dimensi lebar/tinggi maksimal dalam piksel (default: 1600 px agar teks dokumen tetap terbaca). */
  maxWidthOrHeight?: number;
  /** Callback progres kompresi 0 - 100. */
  onProgress?: (progress: number) => void;
  /** Signal pembatalan opsional. */
  signal?: AbortSignal;
}

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

const DEFAULT_MOBILE_MAX_SIZE_MB = 0.8;
const DEFAULT_MAX_WIDTH_OR_HEIGHT = 1600;
const DEFAULT_INITIAL_QUALITY = 0.82;

export function isAllowedDocumentMimeType(
  mimeType: string
): mimeType is AllowedDocumentMimeType {
  return (ALLOWED_DOCUMENT_MIME_TYPES as readonly string[]).includes(mimeType);
}

export function isCompressibleImageMimeType(mimeType: string): boolean {
  return mimeType === "image/jpeg" || mimeType === "image/png";
}

/**
 * Memvalidasi tipe MIME dan batas ukuran file (maksimal 2 MB).
 */
export function validateDocumentFile(file: File): FileValidationResult {
  if (!isAllowedDocumentMimeType(file.type)) {
    return {
      valid: false,
      error: "Format file tidak didukung. Gunakan JPG, PNG, atau PDF.",
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      error: "File kosong (0 byte). Pilih file dokumen yang valid.",
    };
  }

  if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
    return {
      valid: false,
      error: "Ukuran file melebihi batas maksimal 2 MB.",
    };
  }

  return { valid: true };
}

/**
 * Mengompres file gambar (JPEG/PNG) di browser sebelum dikirim ke server
 * agar unggahan dari HP wali murid tetap cepat dan hemat kuota.
 * File PDF dilewatkan tanpa kompresi setelah lolos validasi ukuran maksimal 2 MB.
 */
export async function compressImageForUpload(
  file: File,
  options: CompressImageOptions = {}
): Promise<File> {
  if (!isAllowedDocumentMimeType(file.type)) {
    throw new Error("Format file tidak didukung. Gunakan JPG, PNG, atau PDF.");
  }

  if (file.size <= 0) {
    throw new Error("File kosong (0 byte). Pilih file dokumen yang valid.");
  }

  if (file.type === "application/pdf") {
    if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
      throw new Error("Ukuran file PDF melebihi batas maksimal 2 MB.");
    }
    return file;
  }

  const maxSizeMB = options.maxSizeMB ?? DEFAULT_MOBILE_MAX_SIZE_MB;
  const maxWidthOrHeight =
    options.maxWidthOrHeight ?? DEFAULT_MAX_WIDTH_OR_HEIGHT;

  // Jika gambar sudah cukup kecil (<= target dan <= 2 MB), langsung kembalikan
  if (
    file.size <= maxSizeMB * 1024 * 1024 &&
    file.size <= MAX_DOCUMENT_SIZE_BYTES
  ) {
    return file;
  }

  const runCompression = async (targetMimeType: string): Promise<File> => {
    const baseOptions: Options = {
      maxSizeMB,
      maxWidthOrHeight,
      initialQuality: DEFAULT_INITIAL_QUALITY,
      maxIteration: 10,
      preserveExif: false,
      fileType: targetMimeType,
      onProgress: options.onProgress,
      signal: options.signal,
    };

    try {
      return await imageCompression(file, {
        ...baseOptions,
        useWebWorker: true,
      });
    } catch (error: unknown) {
      if (options.signal?.aborted) {
        throw error;
      }
      return await imageCompression(file, {
        ...baseOptions,
        useWebWorker: false,
      });
    }
  };

  let compressedBlob = await runCompression(file.type);
  let outputMime = compressedBlob.type || file.type;
  let outputName = file.name;

  // Fallback: PNG berukuran besar yang tidak dapat diperkecil secara lossy dikonversi ke JPEG
  if (
    compressedBlob.size > MAX_DOCUMENT_SIZE_BYTES &&
    file.type === "image/png"
  ) {
    compressedBlob = await runCompression("image/jpeg");
    outputMime = "image/jpeg";
    outputName = file.name.replace(/\.png$/i, ".jpg");
  }

  const normalizedFile = new File([compressedBlob], outputName, {
    type: outputMime,
    lastModified: Date.now(),
  });

  if (normalizedFile.size > MAX_DOCUMENT_SIZE_BYTES) {
    throw new Error(
      "Ukuran gambar setelah kompresi masih melebihi 2 MB. Silakan gunakan foto dengan resolusi lebih kecil."
    );
  }

  return normalizedFile;
}
