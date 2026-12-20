"use client";

import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Image as ImageIcon,
  Loader2,
  RotateCw,
  User,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type {
  JenisDokumen,
  JenisKelamin,
  StatusDokumen,
  StatusPendaftaran,
} from "@/generated/prisma/client";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

export interface PreviewApplicantDocument {
  id: string;
  jenis: JenisDokumen;
  namaFile: string;
  mimeType: string;
  ukuranByte: number;
  status: StatusDokumen;
  catatan?: string | null;
}

export interface PreviewApplicantData {
  id: string;
  nomorPendaftaran: string;
  namaLengkap: string;
  nik: string;
  nisn?: string | null;
  noKk: string;
  tempatLahir: string;
  tanggalLahir: string | Date;
  jenisKelamin: JenisKelamin;
  asalSekolah?: string | null;
  alamat: string;
  namaAyah: string;
  namaIbu: string;
  namaWali?: string | null;
  noHpWa: string;
  status: StatusPendaftaran;
  catatanVerifikasi?: string | null;
  penanggungJawabName?: string | null;
  gelombangNama?: string;
  tahunAjaran?: string;
  dokumen: PreviewApplicantDocument[];
}

export interface DocumentPreviewDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  applicant: PreviewApplicantData | null;
  initialDocumentId?: string | null;
  /** Slot tombol aksi verifikasi panitia di bagian bawah panel kiri. */
  verificationActions?: React.ReactNode;
  /** Handler opsional untuk memverifikasi status dokumen individual (VALID / TIDAK_VALID). */
  onVerifyDokumen?: (
    dokumenId: string,
    status: StatusDokumen,
    catatan?: string
  ) => Promise<{ success: boolean; error?: string }>;
}

const JENIS_DOKUMEN_LABEL: Record<JenisDokumen, string> = {
  KARTU_KELUARGA: "Kartu Keluarga (KK)",
  AKTA_KELAHIRAN: "Akta Kelahiran",
  PAS_FOTO: "Pas Foto",
  IJAZAH_TK_RA: "Ijazah / SKL TK / RA",
  KIP_PKH_KKS: "Kartu KIP / PKH / KKS",
  LAINNYA: "Dokumen Lainnya",
};

const STATUS_PENDAFTARAN_LABEL: Record<StatusPendaftaran, string> = {
  DRAFT: "Draft (Belum Diajukan)",
  MENUNGGU_VERIFIKASI: "Menunggu Verifikasi",
  TERVERIFIKASI: "Terverifikasi",
  PERLU_PERBAIKAN: "Perlu Perbaikan",
  DITERIMA: "Diterima",
  DITOLAK: "Ditolak",
};

const STATUS_DOKUMEN_LABEL: Record<StatusDokumen, string> = {
  BELUM_DIVERIFIKASI: "Belum Diverifikasi",
  VALID: "Valid",
  TIDAK_VALID: "Tidak Valid",
};

function formatDateId(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function formatByteSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function StatusBadge({ status }: { status: StatusPendaftaran }) {
  const variant =
    status === "DITOLAK"
      ? "destructive"
      : status === "DITERIMA" || status === "TERVERIFIKASI"
        ? "default"
        : "secondary";

  return (
    <Badge
      variant={variant}
      className={cn(
        status === "PERLU_PERBAIKAN" && "bg-accent text-accent-foreground"
      )}
    >
      {STATUS_PENDAFTARAN_LABEL[status]}
    </Badge>
  );
}

function InfoRow({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-1 gap-0.5 py-1.5 text-xs sm:grid-cols-[120px_1fr] sm:gap-2 sm:py-1">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium break-words text-foreground">{value}</span>
    </div>
  );
}

/**
 * Drawer split-view untuk verifikasi panitia:
 * Panel kiri menampilkan data siswa & daftar dokumen,
 * Panel kanan menampilkan pratinjau file langsung melalui API proxy `/api/dokumen/[id]`.
 */
export function DocumentPreviewDrawer({
  open,
  onOpenChange,
  applicant,
  initialDocumentId,
  verificationActions,
  onVerifyDokumen,
}: DocumentPreviewDrawerProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 p-0 sm:max-w-5xl lg:max-w-6xl"
      >
        {/* Top Header */}
        <SheetHeader className="border-b border-border bg-card px-6 py-4 pr-12">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <SheetTitle className="flex items-center gap-2 text-base font-bold">
                <User className="size-4 text-primary" />
                <span>
                  {applicant?.namaLengkap ?? "Pratinjau Data Pendaftar"}
                </span>
              </SheetTitle>
              <SheetDescription className="text-xs">
                {applicant
                  ? `No. Pendaftaran ${applicant.nomorPendaftaran}${
                      applicant.gelombangNama
                        ? ` • ${applicant.gelombangNama}`
                        : ""
                    }${
                      applicant.tahunAjaran ? ` (${applicant.tahunAjaran})` : ""
                    }`
                  : "Memuat rincian calon murid dan berkas pendukung."}
              </SheetDescription>
            </div>

            {applicant && <StatusBadge status={applicant.status} />}
          </div>
        </SheetHeader>

        {/* Split-View Body (key resets viewer state cleanly when applicant/initial doc changes) */}
        {!open || !applicant ? (
          <div className="flex flex-1 items-center justify-center p-8 text-sm text-muted-foreground">
            Pilih pendaftar untuk melihat data dan pratinjau dokumen.
          </div>
        ) : (
          <DocumentPreviewBody
            key={`${applicant.id}-${initialDocumentId ?? ""}`}
            applicant={applicant}
            initialDocumentId={initialDocumentId}
            verificationActions={verificationActions}
            onVerifyDokumen={onVerifyDokumen}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function DocumentPreviewBody({
  applicant,
  initialDocumentId,
  verificationActions,
  onVerifyDokumen,
}: {
  applicant: PreviewApplicantData;
  initialDocumentId?: string | null;
  verificationActions?: React.ReactNode;
  onVerifyDokumen?: (
    dokumenId: string,
    status: StatusDokumen,
    catatan?: string
  ) => Promise<{ success: boolean; error?: string }>;
}) {
  const initialDoc =
    applicant.dokumen.find((doc) => doc.id === initialDocumentId) ??
    applicant.dokumen[0] ??
    null;

  const [selectedDocId, setSelectedDocId] = React.useState<string | null>(
    initialDoc?.id ?? null
  );
  const [mobileTab, setMobileTab] = React.useState<"info" | "preview">("info");
  const [zoomLevel, setZoomLevel] = React.useState<number>(1);
  const [rotationDeg, setRotationDeg] = React.useState<number>(0);
  const [isPreviewLoading, setIsPreviewLoading] = React.useState<boolean>(
    Boolean(initialDoc)
  );
  const [previewErrorMessage, setPreviewErrorMessage] = React.useState<
    string | null
  >(null);
  const [pdfPreview, setPdfPreview] = React.useState<{
    docId: string;
    url: string;
  } | null>(null);
  const [docNoteDraft, setDocNoteDraft] = React.useState<string>(
    initialDoc?.catatan ?? ""
  );
  const [isVerifyingDoc, setIsVerifyingDoc] = React.useState(false);
  const [docVerifyError, setDocVerifyError] = React.useState<string | null>(
    null
  );

  const activeDocument = React.useMemo(() => {
    if (applicant.dokumen.length === 0) {
      return null;
    }
    return (
      applicant.dokumen.find((doc) => doc.id === selectedDocId) ??
      applicant.dokumen[0]
    );
  }, [applicant, selectedDocId]);

  const previewUrl = activeDocument
    ? `/api/dokumen/${encodeURIComponent(activeDocument.id)}`
    : null;
  const downloadUrl = activeDocument
    ? `/api/dokumen/${encodeURIComponent(activeDocument.id)}?download=1`
    : null;

  const isPdf = activeDocument?.mimeType === "application/pdf";
  const activeDocId = activeDocument?.id ?? null;
  const pdfObjectUrl =
    isPdf && pdfPreview && pdfPreview.docId === activeDocId
      ? pdfPreview.url
      : null;

  React.useEffect(() => {
    if (!isPdf || !previewUrl || !activeDocId) {
      return;
    }

    let revoked = false;
    let createdObjectUrl: string | null = null;
    const controller = new AbortController();

    async function loadPdfBlob(url: string, docId: string) {
      try {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) {
          let message =
            "Pastikan sesi panitia aktif dan file tersedia di Google Drive.";
          try {
            const json = (await res.json()) as { error?: string };
            if (json.error) {
              message = json.error;
            }
          } catch {
            // abaikan parsing non-JSON
          }
          if (!revoked) {
            setPreviewErrorMessage(message);
            setPdfPreview(null);
          }
          return;
        }

        const contentType = res.headers.get("content-type") ?? "";
        if (!contentType.includes("pdf")) {
          if (!revoked) {
            setPreviewErrorMessage("Format dokumen PDF tidak valid.");
            setPdfPreview(null);
          }
          return;
        }

        const blob = await res.blob();
        createdObjectUrl = URL.createObjectURL(blob);
        if (!revoked) {
          setPdfPreview({ docId, url: createdObjectUrl });
        } else {
          URL.revokeObjectURL(createdObjectUrl);
        }
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (!revoked) {
          setPreviewErrorMessage("Gagal mengambil file PDF dari server.");
        }
      } finally {
        if (!revoked) {
          setIsPreviewLoading(false);
        }
      }
    }

    void loadPdfBlob(previewUrl, activeDocId);

    return () => {
      revoked = true;
      controller.abort();
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [isPdf, previewUrl, activeDocId]);

  const handleSelectDocument = (docId: string) => {
    setMobileTab("preview");
    if (docId === activeDocument?.id) {
      return;
    }
    const nextDoc = applicant.dokumen.find((doc) => doc.id === docId);
    setSelectedDocId(docId);
    setDocNoteDraft(nextDoc?.catatan ?? "");
    setDocVerifyError(null);
    setZoomLevel(1);
    setRotationDeg(0);
    setPreviewErrorMessage(null);
    setIsPreviewLoading(true);
  };

  const handleVerifyDocument = async (nextStatus: StatusDokumen) => {
    if (!activeDocument || !onVerifyDokumen) {
      return;
    }
    setDocVerifyError(null);
    setIsVerifyingDoc(true);
    try {
      const res = await onVerifyDokumen(
        activeDocument.id,
        nextStatus,
        docNoteDraft.trim() || undefined
      );
      if (!res.success) {
        setDocVerifyError(
          res.error ?? "Gagal memperbarui status dokumen ini."
        );
      }
    } finally {
      setIsVerifyingDoc(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[380px_1fr]">
      {/* Mobile Tab Switcher (Data vs Preview) */}
      <div className="grid grid-cols-2 gap-1.5 border-b border-border bg-muted/40 p-2 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileTab("info")}
          className={cn(
            "rounded-lg px-3 py-2 text-xs font-semibold transition-colors",
            mobileTab === "info"
              ? "bg-card text-primary shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          Data &amp; Verifikasi
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("preview")}
          className={cn(
            "rounded-lg px-3 py-2 text-xs font-semibold transition-colors",
            mobileTab === "preview"
              ? "bg-card text-primary shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          Pratinjau Berkas ({applicant.dokumen.length})
        </button>
      </div>

      {/* Panel Kiri: Identitas Siswa & Daftar Dokumen */}
      <div
        className={cn(
          "min-h-0 flex-1 flex-col bg-card lg:flex lg:border-r lg:border-border",
          mobileTab === "info" ? "flex" : "hidden"
        )}
      >
        <ScrollArea className="min-h-0 flex-1 p-4 sm:p-5">
          <div className="space-y-5">
            <section>
              <h3 className="mb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Identitas Calon Murid
              </h3>
              <div className="rounded-lg border border-border bg-background/60 p-3">
                <InfoRow
                  label="Nama Lengkap"
                  value={applicant.namaLengkap}
                />
                <InfoRow label="NIK" value={applicant.nik} />
                <InfoRow label="No. KK" value={applicant.noKk} />
                {applicant.nisn && (
                  <InfoRow label="NISN" value={applicant.nisn} />
                )}
                <InfoRow
                  label="Tempat, Tgl Lahir"
                  value={`${applicant.tempatLahir}, ${formatDateId(applicant.tanggalLahir)}`}
                />
                <InfoRow
                  label="Jenis Kelamin"
                  value={
                    applicant.jenisKelamin === "LAKI_LAKI"
                      ? "Laki-laki"
                      : "Perempuan"
                  }
                />
                <InfoRow
                  label="Asal TK/RA"
                  value={applicant.asalSekolah || "-"}
                />
                <InfoRow label="Alamat" value={applicant.alamat} />
                <InfoRow
                  label="Penanggung Jawab"
                  value={applicant.penanggungJawabName || "Mandiri (Online)"}
                />
              </div>
            </section>

            <section>
              <h3 className="mb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Orang Tua / Wali
              </h3>
              <div className="rounded-lg border border-border bg-background/60 p-3">
                <InfoRow label="Nama Ayah" value={applicant.namaAyah} />
                <InfoRow label="Nama Ibu" value={applicant.namaIbu} />
                {applicant.namaWali && (
                  <InfoRow label="Nama Wali" value={applicant.namaWali} />
                )}
                <InfoRow label="No. HP / WA" value={applicant.noHpWa} />
              </div>
            </section>

            {applicant.catatanVerifikasi && (
              <section>
                <h3 className="mb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  Catatan Verifikasi
                </h3>
                <div className="rounded-lg border border-border bg-muted/50 p-3 text-xs text-foreground">
                  {applicant.catatanVerifikasi}
                </div>
              </section>
            )}

            <Separator />

            <section>
              <h3 className="mb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Berkas Terunggah ({applicant.dokumen.length})
              </h3>
              {applicant.dokumen.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
                  Belum ada dokumen yang diunggah.
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {applicant.dokumen.map((doc) => {
                    const isSelected = activeDocument?.id === doc.id;
                    const docIsPdf = doc.mimeType === "application/pdf";

                    return (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => handleSelectDocument(doc.id)}
                        className={cn(
                          "flex w-full items-start gap-2.5 rounded-lg border p-2.5 text-left transition-colors",
                          isSelected
                            ? "border-primary bg-primary/5"
                            : "border-border bg-background hover:bg-muted/50"
                        )}
                      >
                        <div
                          className={cn(
                            "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md",
                            isSelected
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted text-muted-foreground"
                          )}
                        >
                          {docIsPdf ? (
                            <FileText className="size-4" />
                          ) : (
                            <ImageIcon className="size-4" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-foreground">
                            {JENIS_DOKUMEN_LABEL[doc.jenis]}
                          </p>
                          <p className="truncate text-[11px] text-muted-foreground">
                            {doc.namaFile} • {formatByteSize(doc.ukuranByte)}
                          </p>
                          <div className="mt-1 inline-flex items-center gap-1 text-[11px]">
                            {doc.status === "VALID" ? (
                              <span className="inline-flex items-center gap-1 font-medium text-primary">
                                <CheckCircle2 className="size-3" />
                                {STATUS_DOKUMEN_LABEL[doc.status]}
                              </span>
                            ) : doc.status === "TIDAK_VALID" ? (
                              <span className="inline-flex items-center gap-1 font-medium text-destructive">
                                <AlertTriangle className="size-3" />
                                {STATUS_DOKUMEN_LABEL[doc.status]}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-muted-foreground">
                                <Clock className="size-3" />
                                {STATUS_DOKUMEN_LABEL[doc.status]}
                              </span>
                            )}
                          </div>
                          {doc.catatan && (
                            <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
                              Catatan: {doc.catatan}
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </ScrollArea>

        {verificationActions && (
          <div className="border-t border-border bg-muted/30 p-4">
            {verificationActions}
          </div>
        )}
      </div>

      {/* Panel Kanan: Preview File dari /api/dokumen/[id] */}
      <div
        className={cn(
          "min-h-0 flex-1 flex-col bg-muted/30 lg:flex",
          mobileTab === "preview" ? "flex" : "hidden"
        )}
      >
        {activeDocument && previewUrl ? (
          <>
            {/* Preview Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-4 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-foreground">
                  {JENIS_DOKUMEN_LABEL[activeDocument.jenis]}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {activeDocument.namaFile}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                {!isPdf && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      onClick={() =>
                        setZoomLevel((prev) => Math.max(0.5, prev - 0.25))
                      }
                      aria-label="Perkecil gambar"
                    >
                      <ZoomOut className="size-3.5" />
                    </Button>
                    <span className="min-w-[44px] text-center text-xs font-medium text-muted-foreground">
                      {Math.round(zoomLevel * 100)}%
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      onClick={() =>
                        setZoomLevel((prev) => Math.min(3, prev + 0.25))
                      }
                      aria-label="Perbesar gambar"
                    >
                      <ZoomIn className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      onClick={() =>
                        setRotationDeg((prev) => (prev + 90) % 360)
                      }
                      aria-label="Putar gambar 90 derajat"
                    >
                      <RotateCw className="size-3.5" />
                    </Button>
                  </>
                )}

                {downloadUrl && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    asChild
                  >
                    <a href={downloadUrl}>
                      <Download className="size-3.5" />
                      <span>Unduh</span>
                    </a>
                  </Button>
                )}
              </div>
            </div>

            {/* Bar Verifikasi Individual Dokumen */}
            {onVerifyDokumen && (
              <div className="flex flex-col gap-2 border-b border-border bg-muted/20 px-4 py-2 sm:flex-row sm:items-center sm:justify-between">
                <input
                  type="text"
                  value={docNoteDraft}
                  onChange={(event) => setDocNoteDraft(event.target.value)}
                  placeholder="Catatan dokumen (opsional, misal: Foto KK buram)..."
                  className="h-8 flex-1 rounded-md border border-input bg-background px-2.5 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant={
                      activeDocument.status === "VALID" ? "default" : "outline"
                    }
                    disabled={isVerifyingDoc}
                    onClick={() => void handleVerifyDocument("VALID")}
                    className="h-8 gap-1 text-xs"
                  >
                    <CheckCircle2 className="size-3.5" />
                    <span>Valid</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={
                      activeDocument.status === "TIDAK_VALID"
                        ? "destructive"
                        : "outline"
                    }
                    disabled={isVerifyingDoc}
                    onClick={() => void handleVerifyDocument("TIDAK_VALID")}
                    className="h-8 gap-1 text-xs"
                  >
                    <AlertTriangle className="size-3.5" />
                    <span>Tidak Valid</span>
                  </Button>
                </div>
                {docVerifyError && (
                  <p className="text-[11px] text-destructive sm:basis-full">
                    {docVerifyError}
                  </p>
                )}
              </div>
            )}

            {/* Preview Canvas */}
            <div className="relative flex flex-1 items-center justify-center overflow-auto p-4">
              {isPreviewLoading && !previewErrorMessage && (
                <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-background/60">
                  <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground shadow-xs">
                    <Loader2 className="size-4 animate-spin text-primary" />
                    <span>Memuat pratinjau berkas...</span>
                  </div>
                </div>
              )}

              {previewErrorMessage ? (
                <div className="flex max-w-sm flex-col items-center gap-2 rounded-xl border border-border bg-card p-6 text-center">
                  <AlertTriangle className="size-8 text-destructive" />
                  <p className="text-sm font-medium text-foreground">
                    Gagal memuat pratinjau dokumen
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {previewErrorMessage}
                  </p>
                </div>
              ) : isPdf ? (
                pdfObjectUrl ? (
                  <iframe
                    key={pdfObjectUrl}
                    src={pdfObjectUrl}
                    title={activeDocument.namaFile}
                    className="h-full min-h-[480px] w-full rounded-lg border border-border bg-card"
                  />
                ) : null
              ) : (
                <div className="flex max-h-full max-w-full items-center justify-center overflow-auto">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    key={previewUrl}
                    src={previewUrl}
                    alt={activeDocument.namaFile}
                    onLoad={() => setIsPreviewLoading(false)}
                    onError={() => {
                      setIsPreviewLoading(false);
                      setPreviewErrorMessage(
                        "Pastikan sesi panitia aktif dan file tersedia di Google Drive."
                      );
                    }}
                    style={{
                      transform: `scale(${zoomLevel}) rotate(${rotationDeg}deg)`,
                    }}
                    className="max-h-[70vh] w-auto rounded-lg border border-border bg-card object-contain shadow-xs transition-transform duration-150"
                  />
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center text-muted-foreground">
            <FileText className="size-10 opacity-40" />
            <p className="text-sm font-medium text-foreground">
              Tidak ada dokumen untuk ditampilkan
            </p>
            <p className="text-xs">
              Calon murid ini belum mengunggah berkas pendukung.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
