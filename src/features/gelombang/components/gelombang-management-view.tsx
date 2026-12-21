"use client";

import * as React from "react";
import type {
  PaginationState,
  SortingState,
  Updater,
} from "@tanstack/react-table";
import {
  AlertCircle,
  CalendarCheck2,
  CalendarRange,
  CheckCircle2,
  MoreHorizontal,
  Pencil,
  Plus,
  Power,
  Trash2,
  Users,
} from "lucide-react";
import type { Role } from "@/generated/prisma/client";
import {
  deleteGelombangAction,
  getGelombangTableAction,
  toggleGelombangStatusAction,
} from "@/features/gelombang/actions";
import type { GelombangSortField } from "@/features/gelombang/schema";
import type {
  GelombangListItem,
  GelombangTableResult,
} from "@/features/gelombang/service";
import { GelombangFormDialog } from "@/features/gelombang/components/gelombang-form-dialog";
import {
  swalClose,
  swalError,
  swalLoading,
  swalSuccess,
  swalToast,
} from "@/lib/swal";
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
import { Card, CardContent } from "@/components/ui/card";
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
import { cn } from "@/lib/utils";

export interface GelombangManagementViewProps {
  initialData: GelombangTableResult;
  userRole: Role;
}

const columnHelper = createDataTableColumnHelper<GelombangListItem>();

const ALLOWED_SORT_FIELDS = new Set<string>([
  "nama",
  "tahunAjaran",
  "tanggalMulai",
  "tanggalSelesai",
  "kuota",
  "isActive",
  "createdAt",
]);

function formatDateId(isoDate: string): string {
  const date = new Date(isoDate);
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

function resolveSortField(id?: string): GelombangSortField {
  if (id && ALLOWED_SORT_FIELDS.has(id)) {
    return id as GelombangSortField;
  }
  return "tanggalMulai";
}

export function GelombangManagementView({
  initialData,
  userRole,
}: GelombangManagementViewProps) {
  const [tableData, setTableData] =
    React.useState<GelombangTableResult>(initialData);
  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  });
  const [sorting, setSorting] = React.useState<SortingState>([
    { id: "tanggalMulai", desc: true },
  ]);
  const [searchInput, setSearchInput] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<
    "ALL" | "ACTIVE" | "INACTIVE"
  >("ALL");

  const [isLoading, setIsLoading] = React.useState(false);
  const [feedbackError, setFeedbackError] = React.useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = React.useState<string | null>(
    null
  );

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingItem, setEditingItem] =
    React.useState<GelombangListItem | null>(null);
  const [deletingItem, setDeletingItem] =
    React.useState<GelombangListItem | null>(null);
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
    const response = await getGelombangTableAction({
      page: pagination.pageIndex + 1,
      pageSize: pagination.pageSize,
      search: debouncedSearch,
      status: statusFilter,
      sortBy: resolveSortField(activeSort?.id),
      sortOrder: activeSort?.desc ? "desc" : "asc",
    });

    setIsLoading(false);

    if (!response.success || !response.data) {
      setFeedbackError(
        response.error ?? "Gagal memuat data gelombang pendaftaran."
      );
      return;
    }

    setTableData(response.data);
  }, [pagination, sorting, debouncedSearch, statusFilter]);

  React.useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    void fetchTableData();
  }, [fetchTableData]);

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

  const handleOpenCreate = () => {
    setEditingItem(null);
    setFormOpen(true);
  };

  const handleOpenEdit = React.useCallback((item: GelombangListItem) => {
    setEditingItem(item);
    setFormOpen(true);
  }, []);

  const handleToggleStatus = React.useCallback(
    async (item: GelombangListItem) => {
      setFeedbackError(null);
      setFeedbackSuccess(null);
      swalLoading(
        "Mengubah Status Gelombang...",
        `Memperbarui status "${item.nama}".`
      );

      const response = await toggleGelombangStatusAction({
        id: item.id,
        isActive: !item.isActive,
      });
      swalClose();

      if (!response.success) {
        const msg = response.error ?? "Gagal mengubah status gelombang.";
        setFeedbackError(msg);
        await swalError("Gagal Mengubah Status", msg);
        return;
      }

      const msg = `Status gelombang "${item.nama}" berhasil ${
        !item.isActive ? "diaktifkan" : "dinonaktifkan"
      }.`;
      setFeedbackSuccess(msg);
      swalToast("success", msg);
      await fetchTableData();
    },
    [fetchTableData]
  );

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
      "Menghapus Gelombang...",
      `Menghapus "${target.nama}" dari sistem.`
    );

    const response = await deleteGelombangAction({ id: target.id });
    swalClose();
    setIsDeleting(false);

    if (!response.success) {
      const msg = response.error ?? "Gagal menghapus gelombang.";
      setFeedbackError(msg);
      await swalError("Gagal Menghapus Gelombang", msg);
      return;
    }

    const msg = `Gelombang "${target.nama}" berhasil dihapus.`;
    setFeedbackSuccess(msg);
    if (tableData.items.length === 1 && pagination.pageIndex > 0) {
      setPagination((prev) => ({ ...prev, pageIndex: prev.pageIndex - 1 }));
    } else {
      await fetchTableData();
    }
    await swalSuccess("Gelombang Dihapus", msg);
  };

  const columns = React.useMemo<DataTableColumns<GelombangListItem>>(
    () =>
      columnHelper.columns([
        columnHelper.accessor("nama", {
          header: "Gelombang",
          cell: (info) => {
            const item = info.row.original;
            return (
              <div className="min-w-[160px] space-y-0.5">
                <p className="font-semibold text-foreground">{item.nama}</p>
                {item.deskripsi && (
                  <p className="line-clamp-1 max-w-xs text-xs text-muted-foreground">
                    {item.deskripsi}
                  </p>
                )}
              </div>
            );
          },
        }),
        columnHelper.accessor("tahunAjaran", {
          header: "Tahun Ajaran",
          cell: (info) => (
            <Badge variant="outline" className="font-medium">
              {info.getValue()}
            </Badge>
          ),
        }),
        columnHelper.accessor("tanggalMulai", {
          header: "Periode Pendaftaran",
          cell: (info) => {
            const item = info.row.original;
            return (
              <div className="text-xs">
                <p className="font-medium text-foreground">
                  {formatDateId(item.tanggalMulai)}
                </p>
                <p className="text-muted-foreground">
                  s.d. {formatDateId(item.tanggalSelesai)}
                </p>
              </div>
            );
          },
        }),
        columnHelper.accessor("kuota", {
          header: "Kuota & Terisi",
          cell: (info) => {
            const item = info.row.original;
            const percentage =
              item.kuota > 0
                ? Math.min(
                    100,
                    Math.round((item.terisiKuota / item.kuota) * 100)
                  )
                : 0;
            const isFull = item.sisaKuota === 0;

            return (
              <div className="min-w-[150px] space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">
                    {item.terisiKuota} / {item.kuota}
                  </span>
                  <span
                    className={cn(
                      "font-medium",
                      isFull ? "text-destructive" : "text-primary"
                    )}
                  >
                    Sisa {item.sisaKuota}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      "h-full transition-all",
                      isFull
                        ? "bg-destructive"
                        : percentage >= 80
                          ? "bg-accent"
                          : "bg-primary"
                    )}
                    style={{ width: `${percentage}%` }}
                  />
                </div>
              </div>
            );
          },
        }),
        columnHelper.accessor("isActive", {
          header: "Status",
          cell: (info) => {
            const isActive = info.getValue();
            return (
              <Badge variant={isActive ? "default" : "secondary"}>
                {isActive ? "Aktif" : "Nonaktif"}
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
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Menu aksi ${item.nama}`}
                  >
                    <MoreHorizontal className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuItem onClick={() => handleOpenEdit(item)}>
                    <Pencil className="size-4" />
                    <span>Edit Gelombang</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => void handleToggleStatus(item)}
                  >
                    <Power className="size-4" />
                    <span>{item.isActive ? "Nonaktifkan" : "Aktifkan"}</span>
                  </DropdownMenuItem>

                  {userRole === "SUPERADMIN" && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => setDeletingItem(item)}
                      >
                        <Trash2 className="size-4" />
                        <span>Hapus</span>
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            );
          },
        }),
      ]),
    [handleOpenEdit, handleToggleStatus, userRole]
  );

  const { summary } = tableData;
  const sisaKuotaAktif = Math.max(0, summary.activeKuota - summary.activePendaftar);

  return (
    <div className="space-y-6">
      {/* Top Action & Feedback */}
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

        <Button
          type="button"
          onClick={handleOpenCreate}
          className="self-start sm:self-auto"
        >
          <Plus className="size-4" />
          <span>Tambah Gelombang</span>
        </Button>
      </div>

      {/* Ringkasan Statistik Kuota */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="flex items-center gap-3 pt-4">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <CalendarRange className="size-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Total Gelombang</p>
              <p className="text-xl font-bold text-foreground">
                {summary.totalGelombang}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center gap-3 pt-4">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <CalendarCheck2 className="size-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Gelombang Aktif</p>
              <p className="text-xl font-bold text-foreground">
                {summary.activeGelombangCount}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center gap-3 pt-4">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
              <Users className="size-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Kuota Terisi</p>
              <p className="text-xl font-bold text-foreground">
                {summary.totalPendaftar} / {summary.totalKuota}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center gap-3 pt-4">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground">
              <CheckCircle2 className="size-5 text-primary" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Sisa Kuota Aktif</p>
              <p className="text-xl font-bold text-foreground">
                {sisaKuotaAktif}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* DataTable Server-Side */}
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
        searchPlaceholder="Cari nama gelombang atau tahun ajaran..."
        isLoading={isLoading}
        emptyMessage="Belum ada gelombang pendaftaran. Klik 'Tambah Gelombang' untuk membuat."
        filterToolbar={
          <Select
            value={statusFilter}
            onValueChange={(value) => {
              if (value === "ALL" || value === "ACTIVE" || value === "INACTIVE") {
                setStatusFilter(value);
                setPagination((prev) => ({ ...prev, pageIndex: 0 }));
              }
            }}
          >
            <SelectTrigger className="w-full bg-card sm:w-[155px]">
              <SelectValue placeholder="Filter status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Status</SelectItem>
              <SelectItem value="ACTIVE">Aktif</SelectItem>
              <SelectItem value="INACTIVE">Nonaktif</SelectItem>
            </SelectContent>
          </Select>
        }
      />

      {/* Modal Tambah / Edit Gelombang */}
      <GelombangFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        initialData={editingItem}
        onSuccess={() => {
          const msg = editingItem
            ? `Gelombang "${editingItem.nama}" berhasil diperbarui.`
            : "Gelombang pendaftaran baru berhasil ditambahkan.";
          setFeedbackSuccess(msg);
          void fetchTableData();
          void swalSuccess("Data Gelombang Tersimpan!", msg);
        }}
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
            <AlertDialogTitle>Hapus Gelombang Pendaftaran?</AlertDialogTitle>
            <AlertDialogDescription>
              Anda akan menghapus gelombang{" "}
              <span className="font-semibold text-foreground">
                {deletingItem?.nama}
              </span>{" "}
              ({deletingItem?.tahunAjaran}). Tindakan ini akan dicatat ke Audit
              Log dan tidak dapat dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => void handleConfirmDelete()}
              disabled={isDeleting}
            >
              {isDeleting ? "Menghapus..." : "Ya, Hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
