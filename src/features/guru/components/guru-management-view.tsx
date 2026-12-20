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
  CheckCircle2,
  Download,
  FileSpreadsheet,
  MoreHorizontal,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
} from "lucide-react";
import {
  deleteGuruAction,
  getGuruTableAction,
} from "@/features/guru/actions";
import { AssignRoleDialog } from "@/features/guru/components/assign-role-dialog";
import { GuruFormDialog } from "@/features/guru/components/guru-form-dialog";
import { ImportGuruDialog } from "@/features/guru/components/import-guru-dialog";
import type { GuruTableQueryInput } from "@/features/guru/schema";
import type { GuruListItem, GuruTableResult } from "@/features/guru/service";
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
import { Checkbox } from "@/components/ui/checkbox";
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

export interface GuruManagementViewProps {
  initialData: GuruTableResult;
  canManageRoles?: boolean;
}

const columnHelper = createDataTableColumnHelper<GuruListItem>();
const ALLOWED_SORT_FIELDS = new Set<string>([
  "namaLengkap",
  "email",
  "nip",
  "createdAt",
]);

function resolveSortField(id?: string): GuruTableQueryInput["sortBy"] {
  if (id && ALLOWED_SORT_FIELDS.has(id)) {
    return id as GuruTableQueryInput["sortBy"];
  }
  return "namaLengkap";
}

export function GuruManagementView({
  initialData,
  canManageRoles = false,
}: GuruManagementViewProps) {
  const [tableData, setTableData] = React.useState<GuruTableResult>(initialData);
  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: initialData.pageSize,
  });
  const [sorting, setSorting] = React.useState<SortingState>([
    { id: "namaLengkap", desc: false },
  ]);
  const [searchInput, setSearchInput] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [statusFilter, setStatusFilter] =
    React.useState<GuruTableQueryInput["status"]>("ALL");
  const [isLoading, setIsLoading] = React.useState(false);

  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [feedbackError, setFeedbackError] = React.useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = React.useState<string | null>(
    null
  );

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<GuruListItem | null>(
    null
  );
  const [importOpen, setImportOpen] = React.useState(false);
  const [assignGurus, setAssignGurus] = React.useState<GuruListItem[]>([]);
  const [deletingItem, setDeletingItem] = React.useState<GuruListItem | null>(
    null
  );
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
      const response = await getGuruTableAction({
        page: pagination.pageIndex + 1,
        pageSize: pagination.pageSize,
        search: debouncedSearch,
        status: statusFilter,
        sortBy: resolveSortField(activeSort?.id),
        sortOrder: activeSort?.desc ? "desc" : "asc",
      });

      if (!response.success || !response.data) {
        setFeedbackError(response.error ?? "Gagal memuat Master Data Guru.");
        return;
      }

      setTableData(response.data);
      setSelectedIds(new Set());
    } finally {
      setIsLoading(false);
    }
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

  const toggleSelectRow = React.useCallback((id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }, []);

  const allVisibleSelected =
    tableData.items.length > 0 &&
    tableData.items.every((item) => selectedIds.has(item.id));

  const toggleSelectAllVisible = React.useCallback(
    (checked: boolean) => {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const item of tableData.items) {
          if (checked) {
            next.add(item.id);
          } else {
            next.delete(item.id);
          }
        }
        return next;
      });
    },
    [tableData.items]
  );

  const selectedGuruItems = React.useMemo(
    () => tableData.items.filter((item) => selectedIds.has(item.id)),
    [tableData.items, selectedIds]
  );

  const handleDeleteConfirm = async () => {
    if (!deletingItem) {
      return;
    }
    setIsDeleting(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);

    try {
      const response = await deleteGuruAction({ id: deletingItem.id });
      if (!response.success) {
        setFeedbackError(response.error ?? "Gagal menghapus data guru.");
        return;
      }

      setFeedbackSuccess(`Guru "${deletingItem.namaLengkap}" telah dihapus.`);
      setDeletingItem(null);
      await fetchTableData();
    } finally {
      setIsDeleting(false);
    }
  };

  const columns: DataTableColumns<GuruListItem> = React.useMemo(
    () =>
      columnHelper.columns([
        columnHelper.display({
          id: "select",
          enableHiding: false,
          header: () => (
            <Checkbox
              aria-label="Pilih semua guru di halaman ini"
              checked={allVisibleSelected}
              onCheckedChange={(checked) =>
                toggleSelectAllVisible(checked === true)
              }
            />
          ),
          cell: (info) => {
            const item = info.row.original;
            return (
              <Checkbox
                aria-label={`Pilih ${item.namaLengkap}`}
                checked={selectedIds.has(item.id)}
                onCheckedChange={(checked) =>
                  toggleSelectRow(item.id, checked === true)
                }
              />
            );
          },
        }),
        columnHelper.accessor("namaLengkap", {
          header: "Nama Guru & Email",
          enableSorting: true,
          cell: (info) => {
            const item = info.row.original;
            return (
              <div className="min-w-[190px] space-y-0.5">
                <p className="font-semibold text-foreground">
                  {item.namaLengkap}
                </p>
                <p className="text-xs text-muted-foreground">{item.email}</p>
              </div>
            );
          },
        }),
        columnHelper.accessor("nip", {
          header: "NIP / NUPTK",
          enableSorting: true,
          cell: (info) => (
            <span className="font-mono text-xs text-foreground">
              {info.getValue() || "-"}
            </span>
          ),
        }),
        columnHelper.display({
          id: "jabatan",
          header: "Jabatan & Status",
          cell: (info) => {
            const item = info.row.original;
            return (
              <div className="space-y-0.5">
                <p className="text-xs font-medium text-foreground">
                  {item.jabatanSekolah || "-"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {[item.statusKepegawaian, item.noHpWa]
                    .filter(Boolean)
                    .join(" • ") || "-"}
                </p>
              </div>
            );
          },
        }),
        columnHelper.display({
          id: "rolePanitia",
          header: "Role & Akun Panitia",
          cell: (info) => {
            const item = info.row.original;
            if (!item.account) {
              return (
                <Badge variant="outline" className="text-muted-foreground">
                  Belum Jadi Panitia
                </Badge>
              );
            }
            return (
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge
                  variant={
                    item.account.role === "SUPERADMIN" ? "default" : "secondary"
                  }
                >
                  {item.account.roleLabel}
                </Badge>
                {!item.account.isActive && (
                  <Badge variant="destructive">Akun Nonaktif</Badge>
                )}
              </div>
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
              <div className="flex items-center gap-1">
                {item.account?.role !== "SUPERADMIN" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setAssignGurus([item])}
                    className="gap-1.5 bg-card"
                  >
                    <ShieldCheck className="size-3.5 text-primary" />
                    <span>{item.account ? "Ubah Role" : "Jadikan Panitia"}</span>
                  </Button>
                )}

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
                    <DropdownMenuItem
                      onClick={() => {
                        setEditingItem(item);
                        setFormOpen(true);
                      }}
                    >
                      <Pencil className="size-4 text-primary" />
                      <span>Edit Data Guru</span>
                    </DropdownMenuItem>
                    {item.account?.role !== "SUPERADMIN" && (
                      <DropdownMenuItem onClick={() => setAssignGurus([item])}>
                        <UserCheck className="size-4 text-primary" />
                        <span>Atur Role Panitia</span>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={() => setDeletingItem(item)}
                    >
                      <Trash2 className="size-4" />
                      <span>Hapus Guru</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            );
          },
        }),
      ]),
    [allVisibleSelected, selectedIds, toggleSelectAllVisible, toggleSelectRow]
  );

  return (
    <div className="space-y-5">
      {/* Feedback & Top Action Bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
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
            <a href="/api/guru/template">
              <Download className="size-4 text-primary" />
              <span>Download Template (.xlsx)</span>
            </a>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setImportOpen(true)}
            className="bg-card"
          >
            <FileSpreadsheet className="size-4 text-primary" />
            <span>Import Excel Guru</span>
          </Button>
          {canManageRoles && (
            <Button variant="outline" size="sm" asChild className="bg-card">
              <Link href="/admin/pengaturan">
                <ShieldCheck className="size-4 text-primary" />
                <span>Kelola Daftar Role</span>
              </Link>
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setEditingItem(null);
              setFormOpen(true);
            }}
          >
            <Plus className="size-4" />
            <span>Tambah Guru</span>
          </Button>
        </div>
      </div>

      {/* Bulk Selection Action Bar */}
      {selectedGuruItems.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3">
          <p className="text-xs font-medium text-foreground">
            <span className="font-bold text-primary">
              {selectedGuruItems.length}
            </span>{" "}
            guru dipilih untuk penugasan role panitia.
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSelectedIds(new Set())}
            >
              Batal Pilih
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => setAssignGurus(selectedGuruItems)}
            >
              <ShieldCheck className="size-4" />
              <span>Tetapkan Role &amp; Buat Akun</span>
            </Button>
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
        searchPlaceholder="Cari nama guru, email, NIP, jabatan..."
        isLoading={isLoading}
        emptyMessage="Belum ada data Master Guru. Tambah manual atau import melalui template Excel."
        toolbarActions={
          <Select
            value={statusFilter}
            onValueChange={(value) => {
              setStatusFilter(value as GuruTableQueryInput["status"]);
              setPagination((prev) => ({ ...prev, pageIndex: 0 }));
            }}
          >
            <SelectTrigger className="w-full bg-card sm:w-[210px]">
              <SelectValue placeholder="Filter status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Guru</SelectItem>
              <SelectItem value="PANITIA">Sudah Jadi Panitia</SelectItem>
              <SelectItem value="NON_PANITIA">Belum Jadi Panitia</SelectItem>
              <SelectItem value="ACTIVE">Guru Aktif</SelectItem>
              <SelectItem value="INACTIVE">Guru Nonaktif</SelectItem>
            </SelectContent>
          </Select>
        }
      />

      {/* Dialogs */}
      <GuruFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editingItem={editingItem}
        onSaved={(msg) => {
          setFeedbackSuccess(msg);
          void fetchTableData();
        }}
      />

      <ImportGuruDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        onImported={(summary) => {
          setFeedbackSuccess(
            `Import selesai: ${summary.insertedGuru} guru baru, ${summary.updatedGuru} diperbarui, ${summary.createdAccounts} akun panitia dibuat.`
          );
          void fetchTableData();
        }}
      />

      <AssignRoleDialog
        open={assignGurus.length > 0}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setAssignGurus([]);
          }
        }}
        selectedGurus={assignGurus}
        roleOptions={tableData.roleOptions}
        onAssigned={(result) => {
          setFeedbackSuccess(
            `${result.assignedCount} guru berhasil ditetapkan ke role "${result.roleNama}" (${result.createdAccounts} akun baru, ${result.updatedAccounts} akun diperbarui).`
          );
          setSelectedIds(new Set());
          void fetchTableData();
        }}
      />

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
            <AlertDialogTitle>Hapus Data Guru?</AlertDialogTitle>
            <AlertDialogDescription>
              Anda akan menghapus{" "}
              <span className="font-semibold text-foreground">
                {deletingItem?.namaLengkap}
              </span>{" "}
              dari Master Data Guru. Akun login terkait (jika ada) tidak ikut
              dihapus agar riwayat Audit Log tetap terjaga.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeleting}
              onClick={handleDeleteConfirm}
            >
              {isDeleting ? "Menghapus..." : "Ya, Hapus Guru"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
