"use client";

import * as React from "react";
import type {
  PaginationState,
  SortingState,
  Updater,
} from "@tanstack/react-table";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  FileBadge2,
  MailCheck,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Plus,
  Printer,
  Send,
  Trash2,
  Users,
} from "lucide-react";
import type { StatusSosialisasi } from "@/generated/prisma/client";
import type { MadrasahSettingsData } from "@/features/pengaturan/schema";
import { downloadBlankFormulirSpmbPdf } from "@/features/pendaftar-admin/pdf-form";
import {
  bulkStatusSosialisasiAction,
  deleteSosialisasiAction,
  getSosialisasiTableAction,
} from "@/features/sosialisasi/actions";
import { SosialisasiFormDialog } from "@/features/sosialisasi/components/sosialisasi-form-dialog";
import { SuratSosialisasiDialog } from "@/features/sosialisasi/components/surat-sosialisasi-dialog";
import { SuratTugasDialog } from "@/features/sosialisasi/components/surat-tugas-dialog";
import type { SosialisasiFilterQueryInput } from "@/features/sosialisasi/schema";
import type {
  SosialisasiItem,
  SosialisasiTableResult,
} from "@/features/sosialisasi/service";
import { StatCard } from "@/components/molecules/stat-card";
import {
  DataTable,
  createDataTableColumnHelper,
  type DataTableColumns,
} from "@/components/organisms/data-table";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { swalClose, swalError, swalLoading, swalSuccess } from "@/lib/swal";
import { cn } from "@/lib/utils";

export interface SosialisasiManagementViewProps {
  initialData: SosialisasiTableResult;
  madrasahSettings?: MadrasahSettingsData;
}

const columnHelper = createDataTableColumnHelper<SosialisasiItem>();

const ALLOWED_SORTS = new Set([
  "tanggalKunjungan",
  "namaTkRa",
  "nomorSurat",
  "status",
  "createdAt",
]);

const STATUS_LABELS: Record<StatusSosialisasi, string> = {
  RENCANA: "Rencana",
  TERKIRIM: "Surat Terkirim",
  SELESAI: "Selesai",
  DIBATALKAN: "Dibatalkan",
};

function resolveSortField(
  id?: string
): SosialisasiFilterQueryInput["sortBy"] {
  if (id && ALLOWED_SORTS.has(id)) {
    return id as SosialisasiFilterQueryInput["sortBy"];
  }
  return "tanggalKunjungan";
}

function formatDateId(iso: string | null): string {
  if (!iso) {
    return "Belum dijadwalkan";
  }
  const date = new Date(`${iso}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function SosialisasiManagementView({
  initialData,
  madrasahSettings,
}: SosialisasiManagementViewProps) {
  const [tableData, setTableData] =
    React.useState<SosialisasiTableResult>(initialData);
  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  });
  const [sorting, setSorting] = React.useState<SortingState>([
    { id: "tanggalKunjungan", desc: false },
  ]);
  const [searchInput, setSearchInput] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [statusFilter, setStatusFilter] =
    React.useState<SosialisasiFilterQueryInput["status"]>("ALL");
  const [guruFilter, setGuruFilter] = React.useState<string>("ALL");
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(
    () => new Set()
  );

  const [isLoading, setIsLoading] = React.useState(false);
  const [isBatchBusy, setIsBatchBusy] = React.useState(false);
  const [feedbackError, setFeedbackError] = React.useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = React.useState<string | null>(
    null
  );

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<SosialisasiItem | null>(
    null
  );
  const [printItems, setPrintItems] = React.useState<SosialisasiItem[]>([]);
  const [sptItems, setSptItems] = React.useState<SosialisasiItem[]>([]);
  const [deletingItem, setDeletingItem] =
    React.useState<SosialisasiItem | null>(null);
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
    try {
      const res = await getSosialisasiTableAction({
        page: pagination.pageIndex + 1,
        pageSize: pagination.pageSize,
        search: debouncedSearch,
        status: statusFilter,
        guruId: guruFilter,
        sortBy: resolveSortField(activeSort?.id),
        sortOrder: activeSort?.desc ? "desc" : "asc",
      });

      if (!res.success || !res.data) {
        setFeedbackError(
          res.error ?? "Gagal memuat daftar target sosialisasi TK/RA."
        );
        return;
      }

      setTableData(res.data);
      setSelectedIds(new Set());
    } finally {
      setIsLoading(false);
    }
  }, [pagination, sorting, debouncedSearch, statusFilter, guruFilter]);

  React.useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    void fetchTableData();
  }, [fetchTableData]);

  const selectedItems = React.useMemo(
    () => tableData.items.filter((item) => selectedIds.has(item.id)),
    [tableData.items, selectedIds]
  );

  const handleBulkStatus = async (status: StatusSosialisasi) => {
    if (selectedItems.length === 0) {
      return;
    }
    setIsBatchBusy(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    swalLoading(
      "Memperbarui Status Surat...",
      `Mengubah ${selectedItems.length} target TK/RA menjadi ${STATUS_LABELS[status]}.`
    );
    try {
      const res = await bulkStatusSosialisasiAction({
        ids: selectedItems.map((i) => i.id),
        status,
      });
      swalClose();
      if (!res.success || !res.data) {
        const msg = res.error ?? "Gagal memperbarui status surat.";
        setFeedbackError(msg);
        await swalError("Gagal Memperbarui Status", msg);
        return;
      }
      const msg = `${res.data.updatedCount} target TK/RA diperbarui menjadi ${STATUS_LABELS[status]}.`;
      setFeedbackSuccess(msg);
      await fetchTableData();
      await swalSuccess("Status Diperbarui!", msg);
    } finally {
      setIsBatchBusy(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingItem) {
      return;
    }
    const target = deletingItem;
    setIsDeleting(true);
    setDeletingItem(null);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    swalLoading(
      "Menghapus Target TK/RA...",
      `Menghapus surat ${target.nomorSurat} (${target.namaTkRa}).`
    );
    try {
      const res = await deleteSosialisasiAction({ id: target.id });
      swalClose();
      if (!res.success) {
        const msg = res.error ?? "Gagal menghapus target sosialisasi.";
        setFeedbackError(msg);
        await swalError("Gagal Menghapus Data", msg);
        return;
      }
      const msg = `Data sosialisasi untuk ${target.namaTkRa} berhasil dihapus.`;
      setFeedbackSuccess(msg);
      await fetchTableData();
      await swalSuccess("Data Dihapus", msg);
    } finally {
      setIsDeleting(false);
    }
  };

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

  const columns = React.useMemo<DataTableColumns<SosialisasiItem>>(
    () =>
      columnHelper.columns([
        columnHelper.accessor("nomorSurat", {
          header: "Nomor Surat",
          cell: (info) => (
            <span className="font-mono text-xs font-bold text-primary">
              {info.row.original.nomorSurat}
            </span>
          ),
        }),
        columnHelper.accessor("namaTkRa", {
          header: "TK / RA Tujuan",
          cell: (info) => {
            const item = info.row.original;
            return (
              <div className="min-w-[200px] space-y-0.5">
                <p className="font-semibold text-foreground">{item.namaTkRa}</p>
                <p className="text-[11px] text-muted-foreground">
                  {item.namaKepalaTk
                    ? `Kepala: ${item.namaKepalaTk}`
                    : item.alamat}
                </p>
              </div>
            );
          },
        }),
        columnHelper.accessor("tanggalKunjungan", {
          header: "Jadwal Kunjungan",
          cell: (info) => {
            const item = info.row.original;
            return (
              <div className="space-y-0.5 text-xs">
                <p className="font-medium text-foreground">
                  {formatDateId(item.tanggalKunjungan)}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {item.waktuKunjungan || "-"}
                </p>
              </div>
            );
          },
        }),
        columnHelper.display({
          id: "tim",
          header: "Petugas Ditunjuk & Proyeksi",
          cell: (info) => {
            const item = info.row.original;
            return (
              <div className="max-w-[260px] space-y-1 text-xs">
                {item.petugas.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {item.petugas.map((p) => (
                      <Badge
                        key={p.id}
                        variant="outline"
                        className="bg-primary/5 px-1.5 py-0 text-[10px] font-medium text-foreground"
                        title={`${p.namaLengkap} — ${p.peran}`}
                      >
                        {p.namaLengkap}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="truncate font-medium text-foreground">
                    {item.timPelaksana || "Belum ditunjuk petugas"}
                  </p>
                )}
                <p className="text-[11px] text-muted-foreground">
                  {item.jumlahSiswaTk !== null
                    ? `Estimasi ${item.jumlahSiswaTk} siswa TK B`
                    : "Belum ada estimasi"}
                </p>
              </div>
            );
          },
        }),
        columnHelper.accessor("status", {
          header: "Status",
          cell: (info) => {
            const st = info.row.original.status;
            const variant =
              st === "DIBATALKAN"
                ? "destructive"
                : st === "SELESAI"
                  ? "default"
                  : "secondary";
            return (
              <Badge
                variant={variant}
                className={cn(
                  st === "TERKIRIM" && "bg-accent/15 text-accent"
                )}
              >
                {STATUS_LABELS[st]}
              </Badge>
            );
          },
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
                onClick={(e) => e.stopPropagation()}
              >
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPrintItems([item])}
                  className="gap-1.5 bg-card"
                >
                  <Printer className="size-3.5 text-primary" />
                  <span>Cetak Surat</span>
                </Button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Menu aksi ${item.namaTkRa}`}
                    >
                      <MoreHorizontal className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-52">
                    <DropdownMenuItem
                      onClick={() => {
                        setEditingItem(item);
                        setFormOpen(true);
                      }}
                    >
                      <Pencil className="size-4 text-primary" />
                      <span>Edit Surat &amp; Jadwal</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setPrintItems([item])}>
                      <Printer className="size-4 text-primary" />
                      <span>Cetak Surat ke TK/RA</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setSptItems([item])}>
                      <FileBadge2 className="size-4 text-primary" />
                      <span>Cetak Surat Tugas (SPT)</span>
                    </DropdownMenuItem>
                    {item.whatsappUrl && (
                      <DropdownMenuItem asChild>
                        <a
                          href={item.whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <MessageCircle className="size-4 text-primary" />
                          <span>Koordinasi WA TK/RA</span>
                        </a>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={() => setDeletingItem(item)}
                    >
                      <Trash2 className="size-4" />
                      <span>Hapus Target</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            );
          },
        }),
      ]),
    []
  );

  return (
    <div className="space-y-5 print:hidden">
      {/* KPI */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total TK / RA Tujuan"
          value={tableData.summary.totalTarget}
          subtitle={`${tableData.summary.rencana} masih rencana`}
          icon={Building2}
          tone="primary"
        />
        <StatCard
          title="Surat Terkirim"
          value={tableData.summary.terkirim}
          subtitle="Menunggu jadwal kunjungan"
          icon={Send}
          tone="accent"
        />
        <StatCard
          title="Selesai Sosialisasi"
          value={tableData.summary.selesai}
          subtitle="Kunjungan terlaksana"
          icon={MailCheck}
          tone="primary"
        />
        <StatCard
          title="Proyeksi Siswa TK B"
          value={tableData.summary.estimasiSiswaTk}
          subtitle="Potensi pendaftar baru"
          icon={Users}
          tone="primary"
        />
      </div>

      {/* Feedback & Top Action */}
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
            onClick={() => downloadBlankFormulirSpmbPdf(madrasahSettings)}
            className="gap-1.5 bg-card"
          >
            <Printer className="size-4 text-primary" />
            <span>Formulir Manual (PDF)</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setEditingItem(null);
              setFormOpen(true);
            }}
            className="gap-1.5"
          >
            <Plus className="size-4" />
            <span>Buat Surat TK/RA Baru</span>
          </Button>
        </div>
      </div>

      {/* Bulk Bar (via Select All) */}
      {selectedItems.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3">
          <p className="text-xs font-medium text-foreground">
            <span className="font-bold text-primary">
              {selectedItems.length}
            </span>{" "}
            target TK/RA dipilih.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBatchBusy}
              onClick={() => setSelectedIds(new Set())}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBatchBusy}
              onClick={() => void handleBulkStatus("TERKIRIM")}
              className="gap-1.5 bg-card"
            >
              <Send className="size-3.5 text-primary" />
              <span>Tandai Terkirim</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBatchBusy}
              onClick={() => void handleBulkStatus("SELESAI")}
              className="gap-1.5 bg-card"
            >
              <CheckCircle2 className="size-3.5 text-primary" />
              <span>Tandai Selesai</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBatchBusy}
              onClick={() => setSptItems(selectedItems)}
              className="gap-1.5 bg-card"
            >
              <FileBadge2 className="size-3.5 text-primary" />
              <span>Cetak Surat Tugas ({selectedItems.length})</span>
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isBatchBusy}
              onClick={() => setPrintItems(selectedItems)}
              className="gap-1.5"
            >
              <Printer className="size-3.5" />
              <span>Cetak Surat TK/RA ({selectedItems.length})</span>
            </Button>
          </div>
        </div>
      )}

      {/* DataTable */}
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
        searchPlaceholder="Cari nama TK/RA, nomor surat, atau kepala sekolah..."
        selectedRowIds={selectedIds}
        onSelectedRowIdsChange={setSelectedIds}
        hideSelectionSummary
        isLoading={isLoading}
        emptyMessage="Belum ada target sosialisasi TK/RA. Klik 'Buat Surat TK/RA Baru'."
        filterToolbar={
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            <Select
              value={statusFilter}
              onValueChange={(value) => {
                setStatusFilter(value as SosialisasiFilterQueryInput["status"]);
                setPagination((prev) => ({ ...prev, pageIndex: 0 }));
              }}
            >
              <SelectTrigger className="w-full bg-card sm:w-[175px]">
                <SelectValue placeholder="Filter status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Status</SelectItem>
                <SelectItem value="RENCANA">Rencana</SelectItem>
                <SelectItem value="TERKIRIM">Surat Terkirim</SelectItem>
                <SelectItem value="SELESAI">Selesai Sosialisasi</SelectItem>
                <SelectItem value="DIBATALKAN">Dibatalkan</SelectItem>
              </SelectContent>
            </Select>

            {tableData.guruOptions.length > 0 && (
              <Select
                value={guruFilter}
                onValueChange={(value) => {
                  setGuruFilter(value);
                  setPagination((prev) => ({ ...prev, pageIndex: 0 }));
                }}
              >
                <SelectTrigger className="w-full bg-card sm:w-[215px]">
                  <SelectValue placeholder="Filter petugas" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua Petugas Guru</SelectItem>
                  {tableData.guruOptions.map((guru) => (
                    <SelectItem key={guru.id} value={guru.id}>
                      {guru.namaLengkap}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        }
      />

      {/* Modal Tambah / Edit */}
      <SosialisasiFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editingItem={editingItem}
        guruOptions={tableData.guruOptions}
        onSaved={(msg) => {
          setFeedbackSuccess(msg);
          void fetchTableData();
          void swalSuccess("Surat Tersimpan!", msg);
        }}
      />

      {/* Dialog Cetak Surat */}
      <SuratSosialisasiDialog
        open={printItems.length > 0}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setPrintItems([]);
        }}
        items={printItems}
        madrasahSettings={madrasahSettings}
      />

      {/* Dialog Cetak Surat Perintah Tugas Petugas */}
      <SuratTugasDialog
        open={sptItems.length > 0}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setSptItems([]);
        }}
        items={sptItems}
        madrasahSettings={madrasahSettings}
      />

      {/* Konfirmasi Hapus */}
      <AlertDialog
        open={Boolean(deletingItem)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setDeletingItem(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Target Sosialisasi?</AlertDialogTitle>
            <AlertDialogDescription>
              Anda akan menghapus surat{" "}
              <span className="font-semibold text-foreground">
                {deletingItem?.nomorSurat}
              </span>{" "}
              untuk {deletingItem?.namaTkRa}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeleting}
              onClick={handleDeleteConfirm}
            >
              {isDeleting ? "Menghapus..." : "Ya, Hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
