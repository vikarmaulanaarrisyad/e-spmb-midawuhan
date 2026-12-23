import type { AllowedMimeType } from "@/lib/google-drive";

/**
 * Memvalidasi magic bytes buffer file agar tipe konten biner benar-benar cocok
 * dengan MIME type yang diklaim client (mencegah spoofing HTML/SVG/script).
 */
export function assertValidDocumentSignature(
  buffer: Buffer,
  claimedMimeType: AllowedMimeType,
  label: string
): void {
  if (buffer.byteLength < 4) {
    throw new Error(`${label}: Isi file kosong atau tidak lengkap.`);
  }

  if (claimedMimeType === "image/jpeg") {
    const isJpeg =
      buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    if (!isJpeg) {
      throw new Error(
        `${label}: Isi file tidak sesuai format JPEG yang valid.`
      );
    }
    return;
  }

  if (claimedMimeType === "image/png") {
    const isPng =
      buffer.byteLength >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a;
    if (!isPng) {
      throw new Error(
        `${label}: Isi file tidak sesuai format PNG yang valid.`
      );
    }
    return;
  }

  if (claimedMimeType === "application/pdf") {
    const header = buffer.subarray(0, 5).toString("ascii");
    if (header !== "%PDF-") {
      throw new Error(
        `${label}: Isi file tidak sesuai format PDF yang valid.`
      );
    }
  }
}
