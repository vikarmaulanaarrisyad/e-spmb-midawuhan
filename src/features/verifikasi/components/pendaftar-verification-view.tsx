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
  CheckCircle2,
  FileSpreadsheet,
  FolderCheck,
  Loader2,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Plus,
  SearchCheck,
  Trash2,
} from "lucide-react";
import type { Role, StatusPendaftaran } from "@/generated/prisma/client";
import { hasPermission, type PermissionKey } from "@/lib/permissions";
import {
  deletePendaftarAction,
  getPendaftarTableAction,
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
  defaultStatusFilter?: PendaftarFilterQueryInput["status"];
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
  MENUNGGU_VERIFIKASI: "Menunggu Verifikasi",
  PERLU_PERBAIKAN: "Perlu Perbaikan",
  TERVERIFIKASI: "Terverifikasi",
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
    gelombangNama: item.gelombangNama,
    tahunAjaran: item.tahunAjaran,
    dokumen: item.dokumen,
  };
}

function VerificationDrawerActions({
  applicant,
  onUpdated,
}: {
  applicant: AdminPendaftarItem;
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

    const response = await updateStatusPendaftarAction(values);
    if (!response.success || !response.data) {
      setSubmitError(response.error ?? "Gagal memperbarui status pendaftar.");
      return;
    }

    setSubmitSuccess(
      `Status diperbarui menjadi ${STATUS_LABELS[response.data.status]}.`
    );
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
                <SelectItem value="MENUNGGU_VERIFIKASI">
                  Menunggu Verifikasi
                </SelectItem>
                <SelectItem value="PERLU_PERBAIKAN">
                  Perlu Perbaikan
                </SelectItem>
                <SelectItem value="TERVERIFIKASI">Terverifikasi</SelectItem>
                <SelectItem value="DITERIMA">Diterima</SelectItem>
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
    </form>
  );
}

export function PendaftarVerificationView({
  initialData,
  userRole,
  userPermissions = [],
  defaultStatusFilter = "ALL",
}: PendaftarVerificationViewProps) {
  const canWrite = hasPermission(userRole, userPermissions, "PENDAFTAR_WRITE");
  const canVerify = hasPermission(
    userRole,
    userPermissions,
    "VERIFIKASI_MANAGE"
  );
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

  const [isLoading, setIsLoading] = React.useState(false);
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
      sortBy: resolveSortField(activeSort?.id),
      sortOrder: activeSort?.desc ? "desc" : "asc",
    });

    setIsLoading(false);

    if (!response.success || !response.data) {
      setFeedbackError(response.error ?? "Gagal memuat data pendaftar.");
      return;
    }

    setTableData(response.data);
  }, [pagination, sorting, debouncedSearch, statusFilter, gelombangFilter]);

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

    setIsDeleting(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);

    const response = await deletePendaftarAction({
      pendaftarId: deletingItem.id,
    });
    setIsDeleting(false);

    if (!response.success) {
      setFeedbackError(response.error ?? "Gagal menghapus pendaftar.");
      setDeletingItem(null);
      return;
    }

    setFeedbackSuccess(
      `Data pendaftar ${deletingItem.nomorPendaftaran} (${deletingItem.namaLengkap}) berhasil dihapus beserta berkasnya.`
    );
    if (selectedApplicant?.id === deletingItem.id) {
      setDrawerOpen(false);
      setSelectedApplicant(null);
    }
    setDeletingItem(null);
    await fetchTableData();
  };

  const exportUrl =
    gelombangFilter !== "ALL"
      ? `/api/export/excel?gelombangId=${encodeURIComponent(gelombangFilter)}`
      : "/api/export/excel";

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
                  <span>Periksa</span>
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
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuItem onClick={() => handleOpenDrawer(item)}>
                      <SearchCheck className="size-4" />
                      <span>
                        {canVerify ? "Verifikasi & Preview" : "Lihat Berkas"}
                      </span>
                    </DropdownMenuItem>
                    {canWrite && (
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
    [canDelete, canVerify, canWrite, handleOpenDrawer]
  );

  return (
    <div className="space-y-5">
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
          {canWrite && (
            <Button asChild size="sm" className="gap-1.5">
              <Link href="/admin/pendaftar/tambah">
                <Plus className="size-4" />
                <span>Input Murid Baru (EMIS)</span>
              </Link>
            </Button>
          )}

          {canExport && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              asChild
              className="bg-card"
            >
              <a href={exportUrl}>
                <FileSpreadsheet className="size-4 text-primary" />
                <span>Export Excel (.xlsx)</span>
              </a>
            </Button>
          )}
        </div>
      </div>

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
              <SelectTrigger className="w-full bg-card sm:w-[180px]">
                <SelectValue placeholder="Filter status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Status</SelectItem>
                <SelectItem value="MENUNGGU_VERIFIKASI">
                  Menunggu Verifikasi
                </SelectItem>
                <SelectItem value="PERLU_PERBAIKAN">Perlu Perbaikan</SelectItem>
                <SelectItem value="TERVERIFIKASI">Terverifikasi</SelectItem>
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
          </div>
        }
      />

      {/* Split-View DocumentPreviewDrawer */}
      <DocumentPreviewDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        applicant={
          selectedApplicant ? toPreviewApplicantData(selectedApplicant) : null
        }
        verificationActions={
          selectedApplicant && canVerify ? (
            <VerificationDrawerActions
              key={selectedApplicant.id}
              applicant={selectedApplicant}
              onUpdated={(updated) => {
                setSelectedApplicant(updated);
                setFeedbackSuccess(
                  `Status ${updated.nomorPendaftaran} (${updated.namaLengkap}) diperbarui menjadi ${STATUS_LABELS[updated.status]}.`
                );
                void fetchTableData();
              }}
            />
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
