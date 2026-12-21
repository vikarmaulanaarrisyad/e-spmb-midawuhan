"use client";

import * as React from "react";
import Link from "next/link";
import type {
  PaginationState,
  SortingState,
  Updater,
} from "@tanstack/react-table";
import {
  AlertCircle,
  Award,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  Hash,
  Layers,
  Loader2,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Printer,
  School,
  UserCheck,
} from "lucide-react";
import type { Role } from "@/generated/prisma/client";
import { hasAnyPermission, type PermissionKey } from "@/lib/permissions";
import { swalClose, swalError, swalLoading, swalSuccess } from "@/lib/swal";
import {
  bulkProcessDiterimaAction,
  getDiterimaTableAction,
  updateSingleDiterimaAction,
} from "@/features/diterima/actions";
import { BatchSkPrintDialog } from "@/features/diterima/components/batch-sk-print-dialog";
import { DaftarHadirPrintDialog } from "@/features/diterima/components/daftar-hadir-print-dialog";
import { SkDiterimaDialog } from "@/features/diterima/components/sk-diterima-dialog";
import type { DiterimaFilterQueryInput } from "@/features/diterima/schema";
import type {
  DiterimaItem,
  DiterimaTableResult,
} from "@/features/diterima/service";
import type { MadrasahSettingsData } from "@/features/pengaturan/service";
import { StatCard } from "@/components/molecules/stat-card";
import {
  DataTable,
  createDataTableColumnHelper,
  type DataTableColumns,
} from "@/components/organisms/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

export interface DiterimaManagementViewProps {
  initialData: DiterimaTableResult;
  userRole: Role;
  userPermissions?: readonly PermissionKey[];
  madrasahSettings?: MadrasahSettingsData;
}

const columnHelper = createDataTableColumnHelper<DiterimaItem>();

const ALLOWED_SORTS = new Set([
  "nomorPendaftaran",
  "namaLengkap",
  "kelasPenempatan",
  "nisMadrasah",
  "createdAt",
]);

function resolveSortField(id?: string): DiterimaFilterQueryInput["sortBy"] {
  if (id && ALLOWED_SORTS.has(id)) {
    return id as DiterimaFilterQueryInput["sortBy"];
  }
  return "nomorPendaftaran";
}

function formatDateShort(iso: string | null): string {
  if (!iso) {
    return "-";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function DiterimaManagementView({
  initialData,
  userRole,
  userPermissions = [],
  madrasahSettings,
}: DiterimaManagementViewProps) {
  const canManage = hasAnyPermission(userRole, userPermissions, [
    "VERIFIKASI_MANAGE",
    "EXPORT_EXCEL",
  ]);
  const canExport = hasAnyPermission(userRole, userPermissions, [
    "EXPORT_EXCEL",
  ]);

  const [tableData, setTableData] =
    React.useState<DiterimaTableResult>(initialData);
  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  });
  const [sorting, setSorting] = React.useState<SortingState>([
    { id: "nomorPendaftaran", desc: false },
  ]);
  const [searchInput, setSearchInput] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [gelombangFilter, setGelombangFilter] = React.useState("ALL");
  const [daftarUlangFilter, setDaftarUlangFilter] =
    React.useState<DiterimaFilterQueryInput["daftarUlangFilter"]>("ALL");
  const [kelasFilter, setKelasFilter] = React.useState("ALL");
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(
    () => new Set()
  );

  const [isLoading, setIsLoading] = React.useState(false);
  const [isBatchBusy, setIsBatchBusy] = React.useState(false);
  const [feedbackError, setFeedbackError] = React.useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = React.useState<string | null>(
    null
  );

  // Dialog states
  const [editingStudent, setEditingStudent] =
    React.useState<DiterimaItem | null>(null);
  const [editDaftarUlang, setEditDaftarUlang] = React.useState(false);
  const [editKelas, setEditKelas] = React.useState("");
  const [editNis, setEditNis] = React.useState("");
  const [editCatatan, setEditCatatan] = React.useState("");
  const [isSavingSingle, setIsSavingSingle] = React.useState(false);

  const [skStudent, setSkStudent] = React.useState<DiterimaItem | null>(null);
  const [batchSkOpen, setBatchSkOpen] = React.useState(false);
  const [daftarHadirOpen, setDaftarHadirOpen] = React.useState(false);
  const [classDialogMode, setClassDialogMode] = React.useState<
    "ASSIGN" | "DISTRIBUTE" | "NIS" | null
  >(null);
  const [batchClassInput, setBatchClassInput] = React.useState("1A");
  const [batchDistributeInput, setBatchDistributeInput] =
    React.useState("1A, 1B");
  const [batchNisPrefix, setBatchNisPrefix] = React.useState("2627");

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
      const res = await getDiterimaTableAction({
        page: pagination.pageIndex + 1,
        pageSize: pagination.pageSize,
        search: debouncedSearch,
        gelombangId: gelombangFilter,
        daftarUlangFilter,
        kelasFilter,
        sortBy: resolveSortField(activeSort?.id),
        sortOrder: activeSort?.desc ? "desc" : "asc",
      });

      if (!res.success || !res.data) {
        setFeedbackError(res.error ?? "Gagal memuat daftar murid diterima.");
        return;
      }

      setTableData(res.data);
      setSelectedIds(new Set());
    } finally {
      setIsLoading(false);
    }
  }, [
    pagination,
    sorting,
    debouncedSearch,
    gelombangFilter,
    daftarUlangFilter,
    kelasFilter,
  ]);

  React.useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    void fetchTableData();
  }, [fetchTableData]);

  const openEditDialog = React.useCallback((student: DiterimaItem) => {
    setEditingStudent(student);
    setEditDaftarUlang(student.isDaftarUlang);
    setEditKelas(student.kelasPenempatan ?? "");
    setEditNis(student.nisMadrasah ?? "");
    setEditCatatan(student.catatanDaftarUlang ?? "");
  }, []);

  const handleSaveSingle = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingStudent) {
      return;
    }
    const target = editingStudent;
    setIsSavingSingle(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    setEditingStudent(null);
    swalLoading(
      "Menyimpan Data Pasca-Diterima...",
      `Memperbarui daftar ulang dan penempatan ${target.namaLengkap}.`
    );
    try {
      const res = await updateSingleDiterimaAction({
        pendaftarId: target.id,
        isDaftarUlang: editDaftarUlang,
        kelasPenempatan: editKelas,
        nisMadrasah: editNis,
        catatanDaftarUlang: editCatatan,
      });
      swalClose();

      if (!res.success || !res.data) {
        const msg = res.error ?? "Gagal menyimpan data daftar ulang.";
        setFeedbackError(msg);
        await swalError("Gagal Menyimpan", msg);
        return;
      }

      const msg = `Data pasca-diterima ${res.data.namaLengkap} (${res.data.nomorPendaftaran}) berhasil diperbarui.`;
      setFeedbackSuccess(msg);
      await fetchTableData();
      await swalSuccess("Berhasil Disimpan!", msg);
    } finally {
      setIsSavingSingle(false);
    }
  };

  const handleRunBatch = async (
    action:
      | "MARK_DAFTAR_ULANG"
      | "UNMARK_DAFTAR_ULANG"
      | "ASSIGN_KELAS"
      | "AUTO_DISTRIBUTE_KELAS"
      | "GENERATE_NIS"
  ) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) {
      return;
    }
    setIsBatchBusy(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    setClassDialogMode(null);
    swalLoading(
      "Memproses Murid Diterima...",
      `Menerapkan pembaruan untuk ${ids.length} murid diterima.`
    );
    try {
      const res = await bulkProcessDiterimaAction({
        pendaftarIds: ids,
        action,
        kelasPenempatan: batchClassInput,
        kelasListRaw: batchDistributeInput,
        nisPrefix: batchNisPrefix,
      });
      swalClose();
      if (!res.success || !res.data) {
        const msg = res.error ?? "Gagal memproses aksi massal murid diterima.";
        setFeedbackError(msg);
        await swalError("Proses Massal Gagal", msg);
        return;
      }

      setFeedbackSuccess(res.data.message);
      await fetchTableData();
      await swalSuccess("Proses Selesai!", res.data.message);
    } finally {
      setIsBatchBusy(false);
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

  const exportParams = new URLSearchParams();
  if (gelombangFilter !== "ALL") {
    exportParams.set("gelombangId", gelombangFilter);
  }
  if (kelasFilter !== "ALL") {
    exportParams.set("kelas", kelasFilter);
  }
  const exportQueryStr = exportParams.toString();
  const exportUrl = exportQueryStr
    ? `/api/export/excel?${exportQueryStr}`
    : "/api/export/excel";

  const selectedStudents = React.useMemo(
    () => tableData.items.filter((item) => selectedIds.has(item.id)),
    [tableData.items, selectedIds]
  );

  const printableStudents =
    selectedStudents.length > 0 ? selectedStudents : tableData.items;
  const activeKelasLabel =
    kelasFilter === "ALL"
      ? "Semua Kelas"
      : kelasFilter === "UNASSIGNED"
        ? "Belum Dapat Kelas"
        : `Kelas ${kelasFilter}`;

  const columns = React.useMemo<DataTableColumns<DiterimaItem>>(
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
          header: "Murid Diterima",
          cell: (info) => {
            const item = info.row.original;
            return (
              <div className="min-w-[180px] space-y-0.5">
                <p className="font-semibold text-foreground">
                  {item.namaLengkap}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {item.jenisKelamin === "LAKI_LAKI" ? "L" : "P"} •{" "}
                  {item.namaAyah} / {item.namaIbu}
                </p>
              </div>
            );
          },
        }),
        columnHelper.accessor("nisMadrasah", {
          header: "NIS Madrasah",
          cell: (info) => {
            const value = info.getValue();
            return value ? (
              <span className="font-mono text-xs font-semibold text-foreground">
                {value}
              </span>
            ) : (
              <span className="text-xs text-muted-foreground">Belum ada</span>
            );
          },
        }),
        columnHelper.accessor("kelasPenempatan", {
          header: "Kelas / Rombel",
          cell: (info) => {
            const value = info.getValue();
            return value ? (
              <Badge variant="default" className="font-semibold">
                Kelas {value}
              </Badge>
            ) : (
              <Badge variant="outline" className="font-normal">
                Belum ditempatkan
              </Badge>
            );
          },
        }),
        columnHelper.display({
          id: "daftarUlang",
          header: "Daftar Ulang",
          cell: (info) => {
            const item = info.row.original;
            return item.isDaftarUlang ? (
              <div className="space-y-0.5">
                <Badge variant="default">Sudah Daftar Ulang</Badge>
                {item.tanggalDaftarUlang && (
                  <p className="text-[10px] text-muted-foreground">
                    {formatDateShort(item.tanggalDaftarUlang)}
                  </p>
                )}
              </div>
            ) : (
              <Badge
                variant="secondary"
                className="bg-accent/15 text-accent font-medium"
              >
                Belum Daftar Ulang
              </Badge>
            );
          },
        }),
        columnHelper.display({
          id: "penanggungJawab",
          header: "Guru Penginput",
          cell: (info) => {
            const item = info.row.original;
            return (
              <span className="text-xs text-muted-foreground">
                {item.penanggungJawabName || "Mandiri (Online)"}
              </span>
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
                  onClick={() => setSkStudent(item)}
                  className="gap-1.5 bg-card"
                >
                  <Printer className="size-3.5 text-primary" />
                  <span>SK</span>
                </Button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Aksi lanjutan ${item.namaLengkap}`}
                    >
                      <MoreHorizontal className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    {canManage && (
                      <DropdownMenuItem onClick={() => openEditDialog(item)}>
                        <Pencil className="size-4 text-primary" />
                        <span>Atur Daftar Ulang / Kelas / NIS</span>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem onClick={() => setSkStudent(item)}>
                      <Printer className="size-4 text-primary" />
                      <span>Cetak Surat Keterangan Diterima</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <a
                        href={item.whatsappAcceptanceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <MessageCircle className="size-4 text-primary" />
                        <span>Kirim Info Diterima (WA)</span>
                      </a>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            );
          },
        }),
      ]),
    [canManage, openEditDialog]
  );

  const selectedCount = selectedIds.size;

  return (
    <div className="space-y-5 print:hidden">
      {/* KPI Pasca-Diterima */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Murid Diterima"
          value={tableData.summary.totalDiterima}
          subtitle="Lolos seleksi verifikator"
          icon={Award}
          tone="primary"
        />
        <StatCard
          title="Sudah Daftar Ulang"
          value={tableData.summary.sudahDaftarUlang}
          subtitle={`${tableData.summary.belumDaftarUlang} belum daftar ulang`}
          icon={ClipboardCheck}
          tone="primary"
        />
        <StatCard
          title="Penempatan Kelas"
          value={tableData.summary.sudahKelas}
          subtitle="Sudah masuk rombel"
          icon={School}
          tone="accent"
        />
        <StatCard
          title="NIS Lokal Madrasah"
          value={tableData.summary.sudahNis}
          subtitle="Siap integrasi RDM & EMIS"
          icon={UserCheck}
          tone="primary"
        />
      </div>

      {/* Feedback & Top Toolbar */}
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

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild className="bg-card">
            <Link href="/admin/verifikasi">Antrean Verifikasi</Link>
          </Button>
          {tableData.items.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDaftarHadirOpen(true)}
              className="gap-1.5 bg-card"
            >
              <Printer className="size-4 text-primary" />
              <span>
                Daftar Hadir (
                {selectedCount > 0 ? `${selectedCount} Terpilih` : activeKelasLabel}
                )
              </span>
            </Button>
          )}
          {canExport && (
            <Button size="sm" asChild className="gap-1.5">
              <a href={exportUrl}>
                <FileSpreadsheet className="size-4" />
                <span>
                  Export EMIS/RDM
                  {kelasFilter !== "ALL" ? ` (${activeKelasLabel})` : ""} (.xlsx)
                </span>
              </a>
            </Button>
          )}
        </div>
      </div>

      {/* Bulk Action Bar (via Select All) */}
      {canManage && selectedCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3">
          <p className="text-xs font-medium text-foreground">
            <span className="font-bold text-primary">{selectedCount}</span>{" "}
            murid diterima dipilih.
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
              size="sm"
              variant="outline"
              disabled={isBatchBusy}
              onClick={() => void handleRunBatch("MARK_DAFTAR_ULANG")}
              className="gap-1.5 bg-card"
            >
              <ClipboardCheck className="size-3.5 text-primary" />
              <span>Tandai Daftar Ulang</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isBatchBusy}
              onClick={() => setClassDialogMode("ASSIGN")}
              className="gap-1.5 bg-card"
            >
              <School className="size-3.5 text-primary" />
              <span>Tetapkan Kelas</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isBatchBusy}
              onClick={() => setClassDialogMode("DISTRIBUTE")}
              className="gap-1.5 bg-card"
            >
              <Layers className="size-3.5 text-primary" />
              <span>Bagi Rombel Otomatis</span>
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isBatchBusy}
              onClick={() => setClassDialogMode("NIS")}
              className="gap-1.5"
            >
              <Hash className="size-3.5" />
              <span>Generate NIS Lokal</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isBatchBusy}
              onClick={() => setBatchSkOpen(true)}
              className="gap-1.5 bg-card"
            >
              <Printer className="size-3.5 text-primary" />
              <span>Cetak SK Kolektif ({selectedCount})</span>
            </Button>
          </div>
        </div>
      )}

      {/* Tabel Murid Diterima */}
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
        searchPlaceholder="Cari nama, no. daftar, NIK, atau NIS..."
        selectedRowIds={selectedIds}
        onSelectedRowIdsChange={setSelectedIds}
        hideSelectionSummary
        isLoading={isLoading}
        emptyMessage="Belum ada murid berstatus Diterima sesuai filter."
        filterToolbar={
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
            <Select
              value={daftarUlangFilter}
              onValueChange={(value) => {
                setDaftarUlangFilter(
                  value as DiterimaFilterQueryInput["daftarUlangFilter"]
                );
                setPagination((prev) => ({ ...prev, pageIndex: 0 }));
              }}
            >
              <SelectTrigger className="w-full bg-card sm:w-[190px]">
                <SelectValue placeholder="Status daftar ulang" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Daftar Ulang</SelectItem>
                <SelectItem value="SUDAH">Sudah Daftar Ulang</SelectItem>
                <SelectItem value="BELUM">Belum Daftar Ulang</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={kelasFilter}
              onValueChange={(value) => {
                setKelasFilter(value);
                setPagination((prev) => ({ ...prev, pageIndex: 0 }));
              }}
            >
              <SelectTrigger className="w-full bg-card sm:w-[180px]">
                <SelectValue placeholder="Filter kelas" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Kelas</SelectItem>
                <SelectItem value="UNASSIGNED">Belum Dapat Kelas</SelectItem>
                {tableData.summary.kelasOptions.map((kelas) => (
                  <SelectItem key={kelas} value={kelas}>
                    Kelas {kelas}
                  </SelectItem>
                ))}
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

      {/* Dialog Edit Satuan Pasca-Diterima */}
      <Dialog
        open={Boolean(editingStudent)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setEditingStudent(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Kelola Daftar Ulang &amp; Penempatan</DialogTitle>
            <DialogDescription>
              {editingStudent?.namaLengkap} ({editingStudent?.nomorPendaftaran})
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveSingle} className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2.5">
              <div>
                <Label htmlFor="single-daftar-ulang" className="text-sm font-medium">
                  Sudah Daftar Ulang
                </Label>
                <p className="text-xs text-muted-foreground">
                  Centang jika wali murid sudah registrasi ulang.
                </p>
              </div>
              <Switch
                id="single-daftar-ulang"
                checked={editDaftarUlang}
                onCheckedChange={setEditDaftarUlang}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="single-kelas">Kelas / Rombel (Contoh: 1A)</Label>
              <Input
                id="single-kelas"
                value={editKelas}
                onChange={(e) => setEditKelas(e.target.value)}
                placeholder="Contoh: 1A"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="single-nis">NIS Lokal Madrasah</Label>
              <Input
                id="single-nis"
                value={editNis}
                onChange={(e) => setEditNis(e.target.value)}
                placeholder="Contoh: 2627001"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="single-catatan">Catatan Daftar Ulang</Label>
              <Textarea
                id="single-catatan"
                rows={2}
                value={editCatatan}
                onChange={(e) => setEditCatatan(e.target.value)}
                placeholder="Contoh: Ukuran seragam M, berkas ijazah TK menyusul."
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingStudent(null)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isSavingSingle}>
                {isSavingSingle && (
                  <Loader2 className="size-4 animate-spin" />
                )}
                <span>Simpan</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Aksi Massal Kelas / Rombel / Generate NIS */}
      <Dialog
        open={Boolean(classDialogMode)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setClassDialogMode(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {classDialogMode === "ASSIGN"
                ? "Tetapkan Kelas untuk Murid Terpilih"
                : classDialogMode === "DISTRIBUTE"
                  ? "Bagi Rombel Otomatis Merata"
                  : "Generate NIS Lokal Madrasah"}
            </DialogTitle>
            <DialogDescription>
              Akan diterapkan ke {selectedCount} murid diterima yang Anda pilih.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {classDialogMode === "ASSIGN" && (
              <div className="space-y-1.5">
                <Label htmlFor="batch-kelas-name">Nama Kelas / Rombel *</Label>
                <Input
                  id="batch-kelas-name"
                  value={batchClassInput}
                  onChange={(e) => setBatchClassInput(e.target.value)}
                  placeholder="Contoh: 1A"
                />
              </div>
            )}

            {classDialogMode === "DISTRIBUTE" && (
              <div className="space-y-1.5">
                <Label htmlFor="batch-kelas-list">
                  Daftar Rombel Tujuan (Pisahkan dengan Koma) *
                </Label>
                <Input
                  id="batch-kelas-list"
                  value={batchDistributeInput}
                  onChange={(e) => setBatchDistributeInput(e.target.value)}
                  placeholder="Contoh: 1A, 1B, 1C"
                />
                <p className="text-xs text-muted-foreground">
                  Sistem akan membagi siswa laki-laki dan perempuan secara
                  seimbang ke setiap kelas.
                </p>
              </div>
            )}

            {classDialogMode === "NIS" && (
              <div className="space-y-1.5">
                <Label htmlFor="batch-nis-prefix">
                  Prefix Tahun Ajaran NIS *
                </Label>
                <Input
                  id="batch-nis-prefix"
                  value={batchNisPrefix}
                  onChange={(e) => setBatchNisPrefix(e.target.value)}
                  placeholder="Contoh: 2627"
                />
                <p className="text-xs text-muted-foreground">
                  Menghasilkan NIS berurutan (contoh: 2627001, 2627002, ...)
                  bagi murid yang belum punya NIS.
                </p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setClassDialogMode(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={isBatchBusy}
              onClick={() =>
                void handleRunBatch(
                  classDialogMode === "ASSIGN"
                    ? "ASSIGN_KELAS"
                    : classDialogMode === "DISTRIBUTE"
                      ? "AUTO_DISTRIBUTE_KELAS"
                      : "GENERATE_NIS"
                )
              }
            >
              {isBatchBusy && <Loader2 className="size-4 animate-spin" />}
              <span>Proses Sekarang</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Cetak Surat Keterangan Diterima */}
      <SkDiterimaDialog
        open={Boolean(skStudent)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setSkStudent(null);
        }}
        student={skStudent}
        madrasahSettings={madrasahSettings}
      />

      {/* Dialog Cetak SK Kolektif */}
      <BatchSkPrintDialog
        open={batchSkOpen}
        onOpenChange={setBatchSkOpen}
        students={selectedStudents}
        madrasahSettings={madrasahSettings}
      />

      {/* Dialog Cetak Daftar Hadir MATSAMA */}
      <DaftarHadirPrintDialog
        open={daftarHadirOpen}
        onOpenChange={setDaftarHadirOpen}
        students={printableStudents}
        kelasLabel={activeKelasLabel}
        madrasahSettings={madrasahSettings}
      />
    </div>
  );
}
