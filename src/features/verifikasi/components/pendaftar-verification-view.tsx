"use client";

import * as React from "react";
import Link from "next/link";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type {
  PaginationState,
  SortingState,
  Updater,
} from "@tanstack/react-table";
import {
  AlertCircle,
  ArrowRightCircle,
  CheckCircle2,
  FileSpreadsheet,
  FolderCheck,
  Loader2,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Plus,
  Printer,
  SearchCheck,
  Send,
  Trash2,
} from "lucide-react";
import type { MadrasahSettingsData } from "@/features/pengaturan/schema";
import { getPendaftarPdfDataAction } from "@/features/pendaftar-admin/actions";
import {
  downloadBlankFormulirSpmbPdf,
  downloadPrefilledFormulirSpmbPdf,
} from "@/features/pendaftar-admin/pdf-form";
import type {
  Role,
  StatusDokumen,
  StatusPendaftaran,
} from "@/generated/prisma/client";
import {
  canViewAllPendaftar,
  hasPermission,
  type PermissionKey,
} from "@/lib/permissions";
import {
  swalClose,
  swalConfirm,
  swalError,
  swalLoading,
  swalSuccess,
  swalToast,
} from "@/lib/swal";
import { ImportPendaftarDialog } from "@/features/pendaftar-admin/components/import-pendaftar-dialog";
import {
  bulkAdvanceStageAction,
  deletePendaftarAction,
  getPendaftarTableAction,
  submitPendaftarToVerifikatorAction,
  updateDokumenStatusAction,
  updateStatusPendaftarAction,
} from "@/features/verifikasi/actions";
import {
  updateStatusPendaftarSchema,
  type PendaftarFilterQueryInput,
  type UpdateStatusPendaftarInput,
} from "@/features/verifikasi/schema";
import type {
  AdminPendaftarItem,
  PendaftarTableResult,
} from "@/features/verifikasi/service";
import { buildWhatsappStatusLink } from "@/features/verifikasi/whatsapp";
import {
  DataTable,
  createDataTableColumnHelper,
  type DataTableColumns,
} from "@/components/organisms/data-table";
import {
  DocumentPreviewDrawer,
  type PreviewApplicantData,
} from "@/components/organisms/document-preview-drawer";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export interface PendaftarVerificationViewProps {
  initialData: PendaftarTableResult;
  userRole: Role;
  userPermissions?: readonly PermissionKey[];
  currentUserId?: string;
  defaultStatusFilter?: PendaftarFilterQueryInput["status"];
  madrasahSettings?: MadrasahSettingsData;
}

const columnHelper = createDataTableColumnHelper<AdminPendaftarItem>();

const ALLOWED_SORT_FIELDS = new Set<string>([
  "createdAt",
  "nomorPendaftaran",
  "namaLengkap",
  "status",
  "tanggalLahir",
]);

const STATUS_LABELS: Record<StatusPendaftaran, string> = {
  DRAFT: "Draft (Belum Diajukan)",
  MENUNGGU_VERIFIKASI: "Menunggu Verifikasi",
  PERLU_PERBAIKAN: "Perlu Perbaikan",
  TERVERIFIKASI: "Terverifikasi (Valid)",
  DITERIMA: "Diterima",
  DITOLAK: "Ditolak",
};

function formatDateTimeId(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function resolveSortField(id?: string): PendaftarFilterQueryInput["sortBy"] {
  if (id && ALLOWED_SORT_FIELDS.has(id)) {
    return id as PendaftarFilterQueryInput["sortBy"];
  }
  return "createdAt";
}

function renderStatusBadge(status: StatusPendaftaran) {
  const variant =
    status === "DITOLAK"
      ? "destructive"
      : status === "DITERIMA" || status === "TERVERIFIKASI"
        ? "default"
        : status === "DRAFT"
          ? "outline"
          : "secondary";

  return (
    <Badge
      variant={variant}
      className={cn(
        status === "PERLU_PERBAIKAN" && "bg-accent text-accent-foreground"
      )}
    >
      {STATUS_LABELS[status]}
    </Badge>
  );
}

function toPreviewApplicantData(item: AdminPendaftarItem): PreviewApplicantData {
  return {
    id: item.id,
    nomorPendaftaran: item.nomorPendaftaran,
    namaLengkap: item.namaLengkap,
    nik: item.nik,
    nisn: item.nisn,
    noKk: item.noKk,
    tempatLahir: item.tempatLahir,
    tanggalLahir: item.tanggalLahir,
    jenisKelamin: item.jenisKelamin,
    asalSekolah: item.asalSekolah,
    alamat: item.alamat,
    namaAyah: item.namaAyah,
    namaIbu: item.namaIbu,
    namaWali: item.namaWali,
    noHpWa: item.noHpWa,
    status: item.status,
    catatanVerifikasi: item.catatanVerifikasi,
    penanggungJawabName: item.penanggungJawabName
      ? `${item.penanggungJawabName}${
          item.penanggungJawabRoleLabel
            ? ` (${item.penanggungJawabRoleLabel})`
            : ""
        }`
      : null,
    gelombangNama: item.gelombangNama,
    tahunAjaran: item.tahunAjaran,
    dokumen: item.dokumen,
  };
}

function VerificationDrawerActions({
  applicant,
  canWrite,
  onUpdated,
}: {
  applicant: AdminPendaftarItem;
  canWrite: boolean;
  onUpdated: (updated: AdminPendaftarItem) => void;
}) {
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = React.useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<UpdateStatusPendaftarInput>({
    resolver: zodResolver(updateStatusPendaftarSchema),
    defaultValues: {
      pendaftarId: applicant.id,
      status: applicant.status,
      catatanVerifikasi: applicant.catatanVerifikasi ?? "",
    },
  });

  const watchedStatus = useWatch({ control, name: "status" });
  const watchedCatatan = useWatch({ control, name: "catatanVerifikasi" });

  const liveWhatsappUrl = buildWhatsappStatusLink({
    noHpWa: applicant.noHpWa,
    namaLengkap: applicant.namaLengkap,
    nomorPendaftaran: applicant.nomorPendaftaran,
    status: watchedStatus ?? applicant.status,
    catatanVerifikasi: watchedCatatan,
  });

  const onSubmit = async (values: UpdateStatusPendaftarInput) => {
    setSubmitError(null);
    setSubmitSuccess(null);
    swalToast("info", "Menyimpan keputusan verifikasi...", 1800);

    const response = await updateStatusPendaftarAction(values);
    if (!response.success || !response.data) {
      const msg = response.error ?? "Gagal memperbarui status pendaftar.";
      setSubmitError(msg);
      swalToast("error", msg);
      return;
    }

    const msg = `Status diperbarui menjadi ${STATUS_LABELS[response.data.status]}.`;
    setSubmitSuccess(msg);
    swalToast("success", msg);
    onUpdated(response.data);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-3" noValidate>
      <input type="hidden" {...register("pendaftarId")} />

      {submitError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}

      {submitSuccess && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-primary/40 bg-primary/10 p-2.5 text-xs text-primary"
        >
          <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" />
          <span>{submitSuccess}</span>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="verifikasi-status" className="text-xs font-semibold">
          Keputusan / Status Verifikasi
        </Label>
        <Controller
          name="status"
          control={control}
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id="verifikasi-status" className="w-full bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="DRAFT">Draft (Belum Diajukan)</SelectItem>
                <SelectItem value="MENUNGGU_VERIFIKASI">
                  Menunggu Verifikasi
                </SelectItem>
                <SelectItem value="PERLU_PERBAIKAN">
                  Kembalikan ke Guru (Perlu Perbaikan)
                </SelectItem>
                <SelectItem value="TERVERIFIKASI">
                  Valid (Lolos Verifikasi)
                </SelectItem>
                <SelectItem value="DITERIMA">
                  Lulus ke Tahap Berikutnya (Diterima)
                </SelectItem>
                <SelectItem value="DITOLAK">Ditolak</SelectItem>
              </SelectContent>
            </Select>
          )}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="verifikasi-catatan" className="text-xs font-semibold">
          Catatan Panitia
        </Label>
        <Textarea
          id="verifikasi-catatan"
          rows={2}
          placeholder="Catatan untuk wali murid (wajib diisi jika Perlu Perbaikan atau Ditolak)"
          aria-invalid={Boolean(errors.catatanVerifikasi)}
          className="bg-card text-xs"
          {...register("catatanVerifikasi")}
        />
        {errors.catatanVerifikasi && (
          <p className="text-[11px] text-destructive">
            {errors.catatanVerifikasi.message}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          type="submit"
          size="sm"
          disabled={isSubmitting}
          className="flex-1 gap-1.5"
        >
          {isSubmitting ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <FolderCheck className="size-3.5" />
          )}
          <span>Simpan Status</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          asChild
          className="gap-1.5 bg-card"
        >
          <a href={liveWhatsappUrl} target="_blank" rel="noopener noreferrer">
            <MessageCircle className="size-3.5 text-primary" />
            <span>Kirim WA</span>
          </a>
        </Button>
      </div>

      {canWrite && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          asChild
          className="w-full gap-1.5"
        >
          <Link href={`/admin/pendaftar/${applicant.id}/edit`}>
            <Pencil className="size-3.5 text-primary" />
            <span>Edit / Lengkapi Data EMIS 4.0</span>
          </Link>
        </Button>
      )}
    </form>
  );
}

function TeacherApplicantActions({
  applicant,
  isSubmitting,
  onSubmitToVerifikator,
}: {
  applicant: AdminPendaftarItem;
  isSubmitting: boolean;
  onSubmitToVerifikator: (id: string) => Promise<void>;
}) {
  const canEdit =
    applicant.status !== "TERVERIFIKASI" &&
    applicant.status !== "DITERIMA" &&
    applicant.status !== "DITOLAK";
  const canSubmit =
    applicant.status === "DRAFT" || applicant.status === "PERLU_PERBAIKAN";

  return (
    <div className="space-y-3">
      {applicant.status === "PERLU_PERBAIKAN" && (
        <div className="rounded-lg border border-accent/40 bg-accent/10 p-3 text-xs">
          <p className="font-semibold text-accent">
            Dikembalikan oleh Tim Verifikator
          </p>
          <p className="mt-1 text-foreground">
            {applicant.catatanVerifikasi ||
              "Periksa kembali data dan berkas siswa lalu ajukan ulang."}
          </p>
        </div>
      )}

      {!canEdit && (
        <p className="rounded-lg border border-primary/25 bg-primary/5 p-2.5 text-xs text-primary">
          Data murid ini sudah dinyatakan Valid/Diterima oleh Tim Verifikator dan
          terkunci dari perubahan penginput.
        </p>
      )}

      <div className="flex flex-col gap-2">
        {canEdit && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            asChild
            className="w-full gap-1.5 bg-card"
          >
            <Link href={`/admin/pendaftar/${applicant.id}/edit`}>
              <Pencil className="size-3.5 text-primary" />
              <span>Edit / Perbaiki Data EMIS 4.0</span>
            </Link>
          </Button>
        )}

        {canSubmit && (
          <Button
            type="button"
            size="sm"
            disabled={isSubmitting}
            onClick={() => void onSubmitToVerifikator(applicant.id)}
            className="w-full gap-1.5"
          >
            {isSubmitting ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Send className="size-3.5" />
            )}
            <span>
              {applicant.status === "PERLU_PERBAIKAN"
                ? "Ajukan Ulang ke Tim Verifikator"
                : "Ajukan ke Tim Verifikator"}
            </span>
          </Button>
        )}
      </div>
    </div>
  );
}

export function PendaftarVerificationView({
  initialData,
  userRole,
  userPermissions = [],
  currentUserId,
  defaultStatusFilter = "ALL",
  madrasahSettings,
}: PendaftarVerificationViewProps) {
  const canWrite = hasPermission(userRole, userPermissions, "PENDAFTAR_WRITE");
  const canVerify = hasPermission(
    userRole,
    userPermissions,
    "VERIFIKASI_MANAGE"
  );
  const canViewAll = canViewAllPendaftar(userRole, userPermissions);
  const canExport = hasPermission(userRole, userPermissions, "EXPORT_EXCEL");
  const canDelete = hasPermission(
    userRole,
    userPermissions,
    "PENDAFTAR_DELETE"
  );
  const [tableData, setTableData] =
    React.useState<PendaftarTableResult>(initialData);
  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  });
  const [sorting, setSorting] = React.useState<SortingState>([
    { id: "createdAt", desc: true },
  ]);
  const [searchInput, setSearchInput] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [statusFilter, setStatusFilter] =
    React.useState<PendaftarFilterQueryInput["status"]>(defaultStatusFilter);
  const [gelombangFilter, setGelombangFilter] = React.useState<string>("ALL");
  const [penanggungJawabFilter, setPenanggungJawabFilter] =
    React.useState<string>("ALL");
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(
    () => new Set()
  );

  const [isLoading, setIsLoading] = React.useState(false);
  const [isBulkProcessing, setIsBulkProcessing] = React.useState(false);
  const [importOpen, setImportOpen] = React.useState(false);
  const [feedbackError, setFeedbackError] = React.useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = React.useState<string | null>(
    null
  );

  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [selectedApplicant, setSelectedApplicant] =
    React.useState<AdminPendaftarItem | null>(null);
  const [deletingItem, setDeletingItem] =
    React.useState<AdminPendaftarItem | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

  const isFirstRender = React.useRef(true);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPagination((prev) =>
        prev.pageIndex === 0 ? prev : { ...prev, pageIndex: 0 }
      );
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchTableData = React.useCallback(async () => {
    setIsLoading(true);
    setFeedbackError(null);

    const activeSort = sorting[0];
    const response = await getPendaftarTableAction({
      page: pagination.pageIndex + 1,
      pageSize: pagination.pageSize,
      search: debouncedSearch,
      status: statusFilter,
      gelombangId: gelombangFilter,
      penanggungJawabId: penanggungJawabFilter,
      sortBy: resolveSortField(activeSort?.id),
      sortOrder: activeSort?.desc ? "desc" : "asc",
    });

    setIsLoading(false);

    if (!response.success || !response.data) {
      setFeedbackError(response.error ?? "Gagal memuat data pendaftar.");
      return;
    }

    setTableData(response.data);
    setSelectedIds(new Set());
  }, [
    pagination,
    sorting,
    debouncedSearch,
    statusFilter,
    gelombangFilter,
    penanggungJawabFilter,
  ]);

  React.useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    void fetchTableData();
  }, [fetchTableData]);

  const handleOpenDrawer = React.useCallback((item: AdminPendaftarItem) => {
    setSelectedApplicant(item);
    setDrawerOpen(true);
  }, []);

  const handlePaginationChange = (updater: Updater<PaginationState>) => {
    setPagination((prev) =>
      typeof updater === "function" ? updater(prev) : updater
    );
  };

  const handleSortingChange = (updater: Updater<SortingState>) => {
    setSorting((prev) =>
      typeof updater === "function" ? updater(prev) : updater
    );
    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem) {
      return;
    }

    const target = deletingItem;
    setIsDeleting(true);
    setDeletingItem(null);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    swalLoading(
      "Menghapus Data Pendaftar...",
      `Membersihkan arsip Google Drive dan database untuk ${target.namaLengkap}.`
    );

    try {
      const response = await deletePendaftarAction({
        pendaftarId: target.id,
      });
      swalClose();

      if (!response.success) {
        const msg = response.error ?? "Gagal menghapus pendaftar.";
        setFeedbackError(msg);
        await swalError("Gagal Menghapus Data", msg);
        return;
      }

      const msg = `Data pendaftar ${target.nomorPendaftaran} (${target.namaLengkap}) berhasil dihapus beserta berkasnya.`;
      setFeedbackSuccess(msg);
      if (selectedApplicant?.id === target.id) {
        setDrawerOpen(false);
        setSelectedApplicant(null);
      }
      if (tableData.items.length === 1 && pagination.pageIndex > 0) {
        setPagination((prev) => ({ ...prev, pageIndex: prev.pageIndex - 1 }));
      } else {
        await fetchTableData();
      }
      await swalSuccess("Pendaftar Dihapus", msg);
    } finally {
      setIsDeleting(false);
    }
  };

  const [isExporting, setIsExporting] = React.useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = React.useState(false);

  const handleDownloadBlankPdf = () => {
    downloadBlankFormulirSpmbPdf(madrasahSettings);
    swalToast(
      "success",
      "Formulir SPMB kosong (PDF) untuk pengisian manual berhasil diunduh."
    );
  };

  const handleDownloadPrefilledPdf = React.useCallback(
    async (pendaftarIds: string[]) => {
      if (pendaftarIds.length === 0) {
        return;
      }
      setFeedbackError(null);
      setIsGeneratingPdf(true);
      swalLoading(
        "Menyiapkan Formulir PDF...",
        pendaftarIds.length > 1
          ? `Menyusun ${pendaftarIds.length} formulir SPMB lengkap sesuai data EMIS 4.0 & KK.`
          : "Menyusun formulir SPMB lengkap sesuai biodata murid & orang tua."
      );
      try {
        const response = await getPendaftarPdfDataAction(pendaftarIds);
        swalClose();
        if (!response.success || !response.data || response.data.length === 0) {
          const msg =
            response.error ?? "Data formulir pendaftar tidak ditemukan.";
          setFeedbackError(msg);
          await swalError("Gagal Membuat PDF", msg);
          return;
        }
        downloadPrefilledFormulirSpmbPdf(response.data, madrasahSettings);
        swalToast(
          "success",
          response.data.length > 1
            ? `${response.data.length} formulir SPMB (PDF) berhasil diunduh.`
            : `Formulir SPMB ${response.data[0]?.namaLengkap ?? ""} berhasil diunduh.`
        );
      } catch {
        swalClose();
        const msg = "Terjadi kendala saat menyusun file PDF formulir SPMB.";
        setFeedbackError(msg);
        await swalError("Kendala Pembuatan PDF", msg);
      } finally {
        setIsGeneratingPdf(false);
      }
    },
    [madrasahSettings]
  );

  const exportUrl =
    gelombangFilter !== "ALL"
      ? `/api/export/excel?gelombangId=${encodeURIComponent(gelombangFilter)}`
      : "/api/export/excel";

  const handleExportExcel = async () => {
    setFeedbackError(null);
    setIsExporting(true);
    swalLoading(
      "Menyiapkan Export Excel...",
      "Mengumpulkan data murid diterima format EMIS 4.0 & RDM."
    );
    try {
      const response = await fetch(exportUrl);
      if (!response.ok) {
        let message = "Gagal mengekspor data Excel.";
        try {
          const json = (await response.json()) as { error?: string };
          if (json.error) {
            message = json.error;
          }
        } catch {
          // abaikan parsing non-JSON
        }
        swalClose();
        setFeedbackError(message);
        await swalError("Gagal Export Excel", message);
        return;
      }

      const blob = await response.blob();
      const disposition = response.headers.get("content-disposition") ?? "";
      const fileMatch = disposition.match(/filename="([^"]+)"/);
      const filename =
        fileMatch?.[1] ?? `SPMB_Diterima_${new Date().toISOString().slice(0, 10)}.xlsx`;

      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      swalClose();
      swalToast("success", `File ${filename} berhasil diunduh`);
    } catch {
      swalClose();
      const msg = "Gagal mengunduh file Excel dari server.";
      setFeedbackError(msg);
      await swalError("Kendala Unduhan", msg);
    } finally {
      setIsExporting(false);
    }
  };

  const selectedItems = React.useMemo(
    () => tableData.items.filter((item) => selectedIds.has(item.id)),
    [tableData.items, selectedIds]
  );

  const submittableSelectedIds = React.useMemo(
    () =>
      selectedItems
        .filter(
          (item) => item.status === "DRAFT" || item.status === "PERLU_PERBAIKAN"
        )
        .map((item) => item.id),
    [selectedItems]
  );

  const handleBulkSubmitToVerifikator = React.useCallback(
    async (targetIds: string[]) => {
      if (targetIds.length === 0) {
        return;
      }
      setIsBulkProcessing(true);
      setFeedbackError(null);
      setFeedbackSuccess(null);
      swalLoading(
        "Mengajukan ke Tim Verifikator...",
        `Mengirim ${targetIds.length} data calon murid untuk diperiksa.`
      );
      try {
        const res = await submitPendaftarToVerifikatorAction({
          pendaftarIds: targetIds,
        });
        swalClose();
        if (!res.success || !res.data) {
          const msg =
            res.error ?? "Gagal mengajukan siswa ke Tim Verifikator.";
          setFeedbackError(msg);
          await swalError("Gagal Mengajukan Data", msg);
          return;
        }
        const msg = `${res.data.submittedCount} siswa berhasil diajukan ke Tim Verifikator.${
          res.data.skippedCount > 0
            ? ` (${res.data.skippedCount} dilewati karena bukan Draft/Perlu Perbaikan)`
            : ""
        }`;
        setFeedbackSuccess(msg);
        setSelectedIds(new Set());
        await fetchTableData();
        await swalSuccess("Pengajuan Terkirim!", msg);
      } finally {
        setIsBulkProcessing(false);
      }
    },
    [fetchTableData]
  );

  const handleBulkAdvanceStage = async (
    targetStatus: "TERVERIFIKASI" | "DITERIMA"
  ) => {
    if (selectedItems.length === 0) {
      return;
    }

    const confirmed = await swalConfirm({
      title:
        targetStatus === "DITERIMA"
          ? `Terima ${selectedItems.length} Murid Terpilih?`
          : `Nyatakan Valid ${selectedItems.length} Murid Terpilih?`,
      text:
        targetStatus === "DITERIMA"
          ? "Murid yang berstatus bukan Draft akan langsung dinyatakan DITERIMA di MI Bustanul Huda Dawuhan."
          : "Murid yang berstatus bukan Draft akan dinyatakan Terverifikasi (Valid).",
      confirmText:
        targetStatus === "DITERIMA" ? "Ya, Terima Murid" : "Ya, Nyatakan Valid",
    });
    if (!confirmed) {
      return;
    }

    setIsBulkProcessing(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    swalLoading(
      "Memproses Verifikasi Massal...",
      `Memperbarui status ${selectedItems.length} calon murid.`
    );
    try {
      const res = await bulkAdvanceStageAction({
        pendaftarIds: selectedItems.map((item) => item.id),
        targetStatus,
      });
      swalClose();
      if (!res.success || !res.data) {
        const msg =
          res.error ?? "Gagal memproses siswa terpilih ke tahap berikutnya.";
        setFeedbackError(msg);
        await swalError("Proses Massal Gagal", msg);
        return;
      }
      const msg = `${res.data.updatedCount} siswa berhasil diperbarui ke status ${STATUS_LABELS[res.data.targetStatus]}.${
        res.data.skippedCount > 0
          ? ` (${res.data.skippedCount} berstatus Draft dilewati karena belum diajukan guru)`
          : ""
      }`;
      setFeedbackSuccess(msg);
      setSelectedIds(new Set());
      await fetchTableData();
      await swalSuccess("Verifikasi Massal Selesai!", msg);
    } finally {
      setIsBulkProcessing(false);
    }
  };

  const handleVerifyDokumen = React.useCallback(
    async (dokumenId: string, status: StatusDokumen, catatan?: string) => {
      const res = await updateDokumenStatusAction({
        dokumenId,
        status,
        catatan,
      });

      if (!res.success || !res.data) {
        return {
          success: false,
          error: res.error ?? "Gagal memverifikasi dokumen.",
        };
      }

      const updatedDoc = res.data;
      setSelectedApplicant((prev) => {
        if (!prev) {
          return prev;
        }
        return {
          ...prev,
          dokumen: prev.dokumen.map((doc) =>
            doc.id === updatedDoc.id
              ? { ...doc, status: updatedDoc.status, catatan: updatedDoc.catatan }
              : doc
          ),
        };
      });
      setFeedbackSuccess(
        `Status berkas ${updatedDoc.namaFile} diperbarui menjadi ${updatedDoc.status}.`
      );
      void fetchTableData();
      return { success: true };
    },
    [fetchTableData]
  );

  const columns = React.useMemo<DataTableColumns<AdminPendaftarItem>>(
    () =>
      columnHelper.columns([
        columnHelper.accessor("nomorPendaftaran", {
          header: "No. Daftar",
          cell: (info) => {
            const item = info.row.original;
            return (
              <div className="space-y-0.5">
                <p className="font-mono text-xs font-bold text-primary">
                  {item.nomorPendaftaran}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {item.gelombangNama}
                </p>
              </div>
            );
          },
        }),
        columnHelper.accessor("namaLengkap", {
          header: "Calon Murid",
          cell: (info) => {
            const item = info.row.original;
            return (
              <div className="min-w-[180px] space-y-0.5">
                <p className="font-semibold text-foreground">
                  {item.namaLengkap}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  NIK: {item.nik}
                </p>
              </div>
            );
          },
        }),
        columnHelper.display({
          id: "wali",
          header: "Orang Tua & WA",
          cell: (info) => {
            const item = info.row.original;
            return (
              <div className="min-w-[140px] space-y-0.5 text-xs">
                <p className="font-medium text-foreground">
                  {item.namaAyah} / {item.namaIbu}
                </p>
                <p className="text-muted-foreground">{item.noHpWa}</p>
              </div>
            );
          },
        }),
        columnHelper.display({
          id: "berkasCount",
          header: "Berkas",
          cell: (info) => {
            const item = info.row.original;
            return (
              <Badge variant="outline" className="font-normal">
                {item.dokumen.length} file
              </Badge>
            );
          },
        }),
        columnHelper.display({
          id: "penanggungJawab",
          header: "Penanggung Jawab",
          cell: (info) => {
            const item = info.row.original;
            if (!item.penanggungJawabName) {
              return (
                <span className="text-xs text-muted-foreground">
                  Mandiri (Online)
                </span>
              );
            }
            return (
              <div className="min-w-[130px] space-y-0.5 text-xs">
                <p className="font-medium text-foreground">
                  {item.penanggungJawabName}
                </p>
                {item.penanggungJawabRoleLabel && (
                  <p className="text-[11px] text-muted-foreground">
                    {item.penanggungJawabRoleLabel}
                  </p>
                )}
              </div>
            );
          },
        }),
        columnHelper.accessor("status", {
          header: "Status",
          cell: (info) => renderStatusBadge(info.getValue()),
        }),
        columnHelper.accessor("createdAt", {
          header: "Tanggal Daftar",
          cell: (info) => (
            <span className="text-xs text-muted-foreground">
              {formatDateTimeId(info.getValue())}
            </span>
          ),
        }),
        columnHelper.display({
          id: "actions",
          header: "Aksi",
          enableHiding: false,
          cell: (info) => {
            const item = info.row.original;
            const canEditThisRow =
              canWrite &&
              (canVerify ||
                (item.status !== "TERVERIFIKASI" &&
                  item.status !== "DITERIMA" &&
                  item.status !== "DITOLAK"));
            const canSubmitThisRow =
              canWrite &&
              (item.status === "DRAFT" || item.status === "PERLU_PERBAIKAN");

            return (
              <div
                className="flex items-center gap-1"
                onClick={(event) => event.stopPropagation()}
              >
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleOpenDrawer(item)}
                  className="gap-1.5 bg-card"
                >
                  <SearchCheck className="size-3.5 text-primary" />
                  <span>{canVerify ? "Periksa" : "Lihat"}</span>
                </Button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Menu aksi ${item.namaLengkap}`}
                    >
                      <MoreHorizontal className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuItem onClick={() => handleOpenDrawer(item)}>
                      <SearchCheck className="size-4" />
                      <span>
                        {canVerify ? "Verifikasi & Preview" : "Lihat Berkas"}
                      </span>
                    </DropdownMenuItem>
                    {canSubmitThisRow && (
                      <DropdownMenuItem
                        disabled={isBulkProcessing}
                        onClick={() =>
                          void handleBulkSubmitToVerifikator([item.id])
                        }
                      >
                        <Send className="size-4 text-primary" />
                        <span>Ajukan ke Verifikator</span>
                      </DropdownMenuItem>
                    )}
                    {canEditThisRow && (
                      <DropdownMenuItem asChild>
                        <Link href={`/admin/pendaftar/${item.id}/edit`}>
                          <Pencil className="size-4 text-primary" />
                          <span>Edit / Lengkapi EMIS</span>
                        </Link>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem asChild>
                      <a
                        href={item.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <MessageCircle className="size-4 text-primary" />
                        <span>Hubungi Wali (WA)</span>
                      </a>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={isGeneratingPdf}
                      onClick={() => void handleDownloadPrefilledPdf([item.id])}
                    >
                      <Printer className="size-4 text-primary" />
                      <span>Cetak Formulir PDF (Terisi)</span>
                    </DropdownMenuItem>

                    {canDelete && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => setDeletingItem(item)}
                        >
                          <Trash2 className="size-4" />
                          <span>Hapus Pendaftar</span>
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            );
          },
        }),
      ]),
    [
      canDelete,
      canVerify,
      canWrite,
      handleBulkSubmitToVerifikator,
      handleDownloadPrefilledPdf,
      handleOpenDrawer,
      isBulkProcessing,
      isGeneratingPdf,
    ]
  );

  return (
    <div className="space-y-5">
      {/* Panduan Alur sesuai Hak Akses Role */}
      <div className="rounded-xl border border-primary/20 bg-primary/5 px-4 py-2.5 text-xs text-foreground">
        {canVerify && canWrite ? (
          <p>
            <span className="font-semibold text-primary">
              Akses Penuh Input &amp; Verifikasi:
            </span>{" "}
            Anda dapat menginput/mengimpor murid baru sekaligus memeriksa berkas,
            mengembalikan ke guru penginput, atau meluluskan ke tahap
            berikutnya.
          </p>
        ) : canVerify ? (
          <p>
            <span className="font-semibold text-primary">
              Mode Tim Verifikator:
            </span>{" "}
            Klik <span className="font-semibold">Periksa</span> pada data yang
            diajukan guru/wali untuk memeriksa berkas, mengembalikan jika tidak
            valid (<span className="font-semibold">Perlu Perbaikan</span>), atau
            meneruskan ke tahap berikutnya (<span className="font-semibold">Terverifikasi / Diterima</span>).
          </p>
        ) : canWrite ? (
          <p>
            <span className="font-semibold text-primary">
              Mode Tim Input Guru:
            </span>{" "}
            Anda mengelola calon murid tanggung jawab Anda sendiri. Data baru
            tersimpan sebagai <span className="font-semibold">Draft</span> —
            centang murid lalu klik{" "}
            <span className="font-semibold">Ajukan ke Tim Verifikator</span>,
            dan perbaiki bila ada pengembalian.
          </p>
        ) : (
          <p>
            <span className="font-semibold text-primary">
              Mode Pemantauan:
            </span>{" "}
            Anda dapat melihat daftar calon murid dan mengunduh rekap sesuai
            hak akses role Anda.
          </p>
        )}
      </div>

      {/* Top Feedback & Export Action */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          {feedbackError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              <AlertCircle className="size-4 shrink-0" />
              <span>{feedbackError}</span>
            </div>
          )}
          {feedbackSuccess && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-lg border border-primary/40 bg-primary/10 px-3 py-2 text-xs text-primary"
            >
              <CheckCircle2 className="size-4 shrink-0" />
              <span>{feedbackSuccess}</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDownloadBlankPdf}
            className="gap-1.5 bg-card"
          >
            <Printer className="size-4 text-primary" />
            <span>Formulir Kosong (PDF)</span>
          </Button>
          {canWrite && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setImportOpen(true)}
                className="gap-1.5 bg-card"
              >
                <FileSpreadsheet className="size-4 text-primary" />
                <span>Import Excel Murid</span>
              </Button>
              <Button asChild size="sm" className="gap-1.5">
                <Link href="/admin/pendaftar/tambah">
                  <Plus className="size-4" />
                  <span>Input Murid Baru (EMIS)</span>
                </Link>
              </Button>
            </>
          )}

          {canExport && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isExporting}
              onClick={() => void handleExportExcel()}
              className="bg-card"
            >
              {isExporting ? (
                <Loader2 className="size-4 animate-spin text-primary" />
              ) : (
                <FileSpreadsheet className="size-4 text-primary" />
              )}
              <span>Export Excel (.xlsx)</span>
            </Button>
          )}
        </div>
      </div>

      {/* Bulk Workflow Action Bar (menggunakan Select All checkbox) */}
      {selectedItems.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3">
          <p className="text-xs font-medium text-foreground">
            <span className="font-bold text-primary">
              {selectedItems.length}
            </span>{" "}
            calon murid dipilih.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBulkProcessing || isGeneratingPdf}
              onClick={() =>
                void handleDownloadPrefilledPdf(
                  selectedItems.map((item) => item.id)
                )
              }
              className="gap-1.5 bg-card"
            >
              {isGeneratingPdf ? (
                <Loader2 className="size-3.5 animate-spin text-primary" />
              ) : (
                <Printer className="size-3.5 text-primary" />
              )}
              <span>Cetak Formulir PDF ({selectedItems.length})</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBulkProcessing}
              onClick={() => setSelectedIds(new Set())}
            >
              Batal Pilih
            </Button>
            {canWrite && submittableSelectedIds.length > 0 && (
              <Button
                type="button"
                size="sm"
                disabled={isBulkProcessing}
                onClick={() =>
                  void handleBulkSubmitToVerifikator(submittableSelectedIds)
                }
                className="gap-1.5"
              >
                {isBulkProcessing ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Send className="size-3.5" />
                )}
                <span>
                  Ajukan ke Tim Verifikator ({submittableSelectedIds.length})
                </span>
              </Button>
            )}
            {canVerify && (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isBulkProcessing}
                  onClick={() => void handleBulkAdvanceStage("TERVERIFIKASI")}
                  className="gap-1.5 bg-card"
                >
                  <CheckCircle2 className="size-3.5 text-primary" />
                  <span>Nyatakan Valid ({selectedItems.length})</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={isBulkProcessing}
                  onClick={() => void handleBulkAdvanceStage("DITERIMA")}
                  className="gap-1.5"
                >
                  <ArrowRightCircle className="size-3.5" />
                  <span>
                    Tahap Berikutnya / Diterima ({selectedItems.length})
                  </span>
                </Button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Server-Side DataTable */}
      <DataTable
        columns={columns}
        data={tableData.items}
        rowCount={tableData.totalCount}
        pagination={pagination}
        onPaginationChange={handlePaginationChange}
        sorting={sorting}
        onSortingChange={handleSortingChange}
        searchValue={searchInput}
        onSearchChange={setSearchInput}
        searchPlaceholder="Cari nama, no. pendaftaran, atau NIK..."
        selectedRowIds={selectedIds}
        onSelectedRowIdsChange={setSelectedIds}
        hideSelectionSummary
        isLoading={isLoading}
        onRowClick={handleOpenDrawer}
        emptyMessage="Tidak ada data pendaftar yang sesuai dengan filter."
        filterToolbar={
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
            <Select
              value={statusFilter}
              onValueChange={(value) => {
                setStatusFilter(
                  value as PendaftarFilterQueryInput["status"]
                );
                setPagination((prev) => ({ ...prev, pageIndex: 0 }));
              }}
            >
              <SelectTrigger className="w-full bg-card sm:w-[190px]">
                <SelectValue placeholder="Filter status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Status</SelectItem>
                <SelectItem value="DRAFT">Draft (Belum Diajukan)</SelectItem>
                <SelectItem value="MENUNGGU_VERIFIKASI">
                  Menunggu Verifikasi
                </SelectItem>
                <SelectItem value="PERLU_PERBAIKAN">
                  Dikembalikan (Perlu Perbaikan)
                </SelectItem>
                <SelectItem value="TERVERIFIKASI">
                  Valid (Terverifikasi)
                </SelectItem>
                <SelectItem value="DITERIMA">Diterima</SelectItem>
                <SelectItem value="DITOLAK">Ditolak</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={gelombangFilter}
              onValueChange={(value) => {
                setGelombangFilter(value);
                setPagination((prev) => ({ ...prev, pageIndex: 0 }));
              }}
            >
              <SelectTrigger className="w-full bg-card sm:w-[190px]">
                <SelectValue placeholder="Filter gelombang" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Gelombang</SelectItem>
                {tableData.gelombangOptions.map((wave) => (
                  <SelectItem key={wave.id} value={wave.id}>
                    {wave.nama} ({wave.tahunAjaran})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {canViewAll && tableData.penanggungJawabOptions.length > 0 && (
              <Select
                value={penanggungJawabFilter}
                onValueChange={(value) => {
                  setPenanggungJawabFilter(value);
                  setPagination((prev) => ({ ...prev, pageIndex: 0 }));
                }}
              >
                <SelectTrigger className="w-full bg-card sm:w-[210px]">
                  <SelectValue placeholder="Filter penanggung jawab" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua Penanggung Jawab</SelectItem>
                  {canWrite && currentUserId && (
                    <SelectItem value={currentUserId}>
                      Inputan Saya Saja
                    </SelectItem>
                  )}
                  <SelectItem value="ONLINE">Mandiri (Online)</SelectItem>
                  {tableData.penanggungJawabOptions
                    .filter((opt) => !(canWrite && opt.id === currentUserId))
                    .map((opt) => (
                      <SelectItem key={opt.id} value={opt.id}>
                        {opt.name} ({opt.roleLabel})
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            )}
          </div>
        }
      />

      {/* Dialog Import Template Excel Murid Baru */}
      <ImportPendaftarDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        waves={tableData.gelombangOptions}
        onImported={(summary) => {
          setFeedbackSuccess(
            `Import Excel selesai: ${summary.insertedCount} calon murid ditambahkan (${summary.skippedCount} gagal).`
          );
          void fetchTableData();
        }}
      />

      {/* Split-View DocumentPreviewDrawer */}
      <DocumentPreviewDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        applicant={
          selectedApplicant ? toPreviewApplicantData(selectedApplicant) : null
        }
        onVerifyDokumen={canVerify ? handleVerifyDokumen : undefined}
        verificationActions={
          selectedApplicant ? (
            canVerify ? (
              <VerificationDrawerActions
                key={selectedApplicant.id}
                applicant={selectedApplicant}
                canWrite={canWrite}
                onUpdated={(updated) => {
                  setSelectedApplicant(updated);
                  setFeedbackSuccess(
                    `Status ${updated.nomorPendaftaran} (${updated.namaLengkap}) diperbarui menjadi ${STATUS_LABELS[updated.status]}.`
                  );
                  void fetchTableData();
                }}
              />
            ) : canWrite ? (
              <TeacherApplicantActions
                key={selectedApplicant.id}
                applicant={selectedApplicant}
                isSubmitting={isBulkProcessing}
                onSubmitToVerifikator={async (id) => {
                  await handleBulkSubmitToVerifikator([id]);
                  setDrawerOpen(false);
                }}
              />
            ) : undefined
          ) : undefined
        }
      />

      {/* Konfirmasi Hapus (Khusus SUPERADMIN) */}
      <AlertDialog
        open={Boolean(deletingItem)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setDeletingItem(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Data Pendaftar?</AlertDialogTitle>
            <AlertDialogDescription>
              Anda akan menghapus{" "}
              <span className="font-semibold text-foreground">
                {deletingItem?.namaLengkap}
              </span>{" "}
              ({deletingItem?.nomorPendaftaran}). Seluruh berkas di Google Drive
              dan database akan dihapus permanen serta dicatat ke Audit Log.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => void handleConfirmDelete()}
              disabled={isDeleting}
            >
              {isDeleting ? "Menghapus..." : "Ya, Hapus Permanen"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
