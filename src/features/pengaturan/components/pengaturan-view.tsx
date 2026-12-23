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
  Building2,
  CheckCircle2,
  IdCard,
  MoreHorizontal,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import type { Role } from "@/generated/prisma/client";
import {
  deletePanitiaUserAction,
  deleteRolePanitiaAction,
  getRoleTableAction,
  getUserTableAction,
} from "@/features/pengaturan/actions";
import { MadrasahSettingsForm } from "@/features/pengaturan/components/madrasah-settings-form";
import { RoleFormDialog } from "@/features/pengaturan/components/role-form-dialog";
import { UserFormDialog } from "@/features/pengaturan/components/user-form-dialog";
import type {
  RoleTableQueryInput,
  UserTableQueryInput,
} from "@/features/pengaturan/schema";
import type {
  MadrasahSettingsData,
  PanitiaUserListItem,
  RolePanitiaListItem,
  RoleTableResult,
  UserTableResult,
} from "@/features/pengaturan/service";
import { PERMISSION_DEFINITIONS } from "@/lib/permissions";
import { swalClose, swalError, swalLoading, swalSuccess } from "@/lib/swal";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export interface PengaturanViewProps {
  initialRoles: RoleTableResult;
  initialUsers: UserTableResult;
  initialSettings: MadrasahSettingsData;
  canManageGuru?: boolean;
  currentActorRole?: Role;
}

const roleColumnHelper = createDataTableColumnHelper<RolePanitiaListItem>();
const userColumnHelper = createDataTableColumnHelper<PanitiaUserListItem>();

const PERMISSION_LABELS = new Map<string, string>(
  PERMISSION_DEFINITIONS.map((item) => [item.key, item.label])
);

const ALLOWED_ROLE_SORTS = new Set(["nama", "kode", "createdAt"]);
const ALLOWED_USER_SORTS = new Set(["name", "email", "createdAt"]);

export function PengaturanView({
  initialRoles,
  initialUsers,
  initialSettings,
  canManageGuru = false,
  currentActorRole = "PANITIA",
}: PengaturanViewProps) {
  const [roleData, setRoleData] = React.useState<RoleTableResult>(initialRoles);
  const [rolePagination, setRolePagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: initialRoles.pageSize,
  });
  const [roleSorting, setRoleSorting] = React.useState<SortingState>([
    { id: "nama", desc: false },
  ]);
  const [roleSearchInput, setRoleSearchInput] = React.useState("");
  const [roleDebouncedSearch, setRoleDebouncedSearch] = React.useState("");
  const [isLoadingRoles, setIsLoadingRoles] = React.useState(false);

  const [userData, setUserData] = React.useState<UserTableResult>(initialUsers);
  const [userPagination, setUserPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: initialUsers.pageSize,
  });
  const [userSorting, setUserSorting] = React.useState<SortingState>([
    { id: "createdAt", desc: true },
  ]);
  const [userSearchInput, setUserSearchInput] = React.useState("");
  const [userDebouncedSearch, setUserDebouncedSearch] = React.useState("");
  const [userRoleFilter, setUserRoleFilter] = React.useState("ALL");
  const [isLoadingUsers, setIsLoadingUsers] = React.useState(false);

  const [feedbackError, setFeedbackError] = React.useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = React.useState<string | null>(
    null
  );

  const [roleFormOpen, setRoleFormOpen] = React.useState(false);
  const [editingRole, setEditingRole] =
    React.useState<RolePanitiaListItem | null>(null);
  const [deletingRole, setDeletingRole] =
    React.useState<RolePanitiaListItem | null>(null);

  const [userFormOpen, setUserFormOpen] = React.useState(false);
  const [editingUser, setEditingUser] =
    React.useState<PanitiaUserListItem | null>(null);
  const [deletingUser, setDeletingUser] =
    React.useState<PanitiaUserListItem | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

  const roleFirstRender = React.useRef(true);
  const userFirstRender = React.useRef(true);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setRoleDebouncedSearch(roleSearchInput.trim());
      setRolePagination((prev) =>
        prev.pageIndex === 0 ? prev : { ...prev, pageIndex: 0 }
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [roleSearchInput]);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setUserDebouncedSearch(userSearchInput.trim());
      setUserPagination((prev) =>
        prev.pageIndex === 0 ? prev : { ...prev, pageIndex: 0 }
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [userSearchInput]);

  const fetchRoles = React.useCallback(async () => {
    setIsLoadingRoles(true);
    const activeSort = roleSorting[0];
    const sortBy: RoleTableQueryInput["sortBy"] =
      activeSort?.id && ALLOWED_ROLE_SORTS.has(activeSort.id)
        ? (activeSort.id as RoleTableQueryInput["sortBy"])
        : "nama";

    try {
      const response = await getRoleTableAction({
        page: rolePagination.pageIndex + 1,
        pageSize: rolePagination.pageSize,
        search: roleDebouncedSearch,
        sortBy,
        sortOrder: activeSort?.desc ? "desc" : "asc",
      });
      if (!response.success || !response.data) {
        setFeedbackError(response.error ?? "Gagal memuat daftar role.");
        return;
      }
      setRoleData(response.data);
    } finally {
      setIsLoadingRoles(false);
    }
  }, [rolePagination, roleSorting, roleDebouncedSearch]);

  const fetchUsers = React.useCallback(async () => {
    setIsLoadingUsers(true);
    const activeSort = userSorting[0];
    const sortBy: UserTableQueryInput["sortBy"] =
      activeSort?.id && ALLOWED_USER_SORTS.has(activeSort.id)
        ? (activeSort.id as UserTableQueryInput["sortBy"])
        : "createdAt";

    try {
      const response = await getUserTableAction({
        page: userPagination.pageIndex + 1,
        pageSize: userPagination.pageSize,
        search: userDebouncedSearch,
        rolePanitiaId: userRoleFilter,
        sortBy,
        sortOrder: activeSort?.desc ? "desc" : "asc",
      });
      if (!response.success || !response.data) {
        setFeedbackError(response.error ?? "Gagal memuat daftar akun panitia.");
        return;
      }
      setUserData(response.data);
    } finally {
      setIsLoadingUsers(false);
    }
  }, [userPagination, userSorting, userDebouncedSearch, userRoleFilter]);

  React.useEffect(() => {
    if (roleFirstRender.current) {
      roleFirstRender.current = false;
      return;
    }
    void fetchRoles();
  }, [fetchRoles]);

  React.useEffect(() => {
    if (userFirstRender.current) {
      userFirstRender.current = false;
      return;
    }
    void fetchUsers();
  }, [fetchUsers]);

  const refreshBoth = () => {
    void fetchRoles();
    void fetchUsers();
  };

  const handleConfirmDeleteRole = async () => {
    if (!deletingRole) {
      return;
    }
    const target = deletingRole;
    setIsDeleting(true);
    setDeletingRole(null);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    swalLoading(
      "Menghapus Role Panitia...",
      `Menghapus role "${target.nama}".`
    );

    try {
      const response = await deleteRolePanitiaAction({ id: target.id });
      swalClose();
      if (!response.success) {
        const msg = response.error ?? "Gagal menghapus role.";
        setFeedbackError(msg);
        await swalError("Gagal Menghapus Role", msg);
        return;
      }
      const msg = `Role "${target.nama}" berhasil dihapus.`;
      setFeedbackSuccess(msg);
      refreshBoth();
      await swalSuccess("Role Dihapus", msg);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!deletingUser) {
      return;
    }
    const target = deletingUser;
    setIsDeleting(true);
    setDeletingUser(null);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    swalLoading(
      "Menghapus Akun Panitia...",
      `Menghapus akun "${target.name}".`
    );

    try {
      const response = await deletePanitiaUserAction({ id: target.id });
      swalClose();
      if (!response.success) {
        const msg = response.error ?? "Gagal menghapus akun panitia.";
        setFeedbackError(msg);
        await swalError("Gagal Menghapus Akun", msg);
        return;
      }
      const msg = `Akun "${target.name}" berhasil dihapus.`;
      setFeedbackSuccess(msg);
      refreshBoth();
      await swalSuccess("Akun Dihapus", msg);
    } finally {
      setIsDeleting(false);
    }
  };

  const roleColumns: DataTableColumns<RolePanitiaListItem> = React.useMemo(
    () =>
      roleColumnHelper.columns([
        roleColumnHelper.accessor("nama", {
          header: "Nama Role / Jabatan",
          enableSorting: true,
          cell: (info) => {
            const item = info.row.original;
            return (
              <div className="min-w-[180px] space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-foreground">
                    {item.nama}
                  </span>
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {item.kode}
                  </Badge>
                </div>
                {item.deskripsi && (
                  <p className="line-clamp-2 text-xs text-muted-foreground">
                    {item.deskripsi}
                  </p>
                )}
              </div>
            );
          },
        }),
        roleColumnHelper.display({
          id: "permissions",
          header: "Hak Akses Menu & Aksi",
          cell: (info) => {
            const item = info.row.original;
            const visible = item.permissions.slice(0, 4);
            const remaining = item.permissions.length - visible.length;
            return (
              <div className="flex max-w-md flex-wrap gap-1">
                {visible.map((perm) => (
                  <Badge key={perm} variant="secondary" className="text-[11px]">
                    {PERMISSION_LABELS.get(perm) ?? perm}
                  </Badge>
                ))}
                {remaining > 0 && (
                  <Badge variant="outline" className="text-[11px]">
                    +{remaining} izin lainnya
                  </Badge>
                )}
              </div>
            );
          },
        }),
        roleColumnHelper.display({
          id: "users",
          header: "Anggota & Status",
          cell: (info) => {
            const item = info.row.original;
            return (
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="outline">{item.userCount} Akun</Badge>
                <Badge variant={item.isActive ? "default" : "destructive"}>
                  {item.isActive ? "Aktif" : "Nonaktif"}
                </Badge>
              </div>
            );
          },
        }),
        roleColumnHelper.display({
          id: "actions",
          header: "Aksi",
          enableHiding: false,
          cell: (info) => {
            const item = info.row.original;
            return (
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setEditingRole(item);
                    setRoleFormOpen(true);
                  }}
                  className="gap-1.5 bg-card"
                >
                  <Pencil className="size-3.5 text-primary" />
                  <span>Atur Izin</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={item.isSystem || item.userCount > 0}
                  title={
                    item.isSystem
                      ? "Role bawaan sistem tidak dapat dihapus"
                      : item.userCount > 0
                        ? "Pindahkan akun dari role ini sebelum menghapus"
                        : "Hapus role"
                  }
                  onClick={() => setDeletingRole(item)}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            );
          },
        }),
      ]),
    []
  );

  const userColumns: DataTableColumns<PanitiaUserListItem> = React.useMemo(
    () =>
      userColumnHelper.columns([
        userColumnHelper.accessor("name", {
          header: "Nama & Email Panitia",
          enableSorting: true,
          cell: (info) => {
            const item = info.row.original;
            return (
              <div className="min-w-[190px] space-y-0.5">
                <p className="font-semibold text-foreground">{item.name}</p>
                <p className="text-xs text-muted-foreground">{item.email}</p>
                {item.guruInfo && (
                  <p className="text-[11px] text-primary">
                    Master Guru
                    {item.guruInfo.jabatanSekolah
                      ? ` • ${item.guruInfo.jabatanSekolah}`
                      : ""}
                  </p>
                )}
              </div>
            );
          },
        }),
        userColumnHelper.display({
          id: "roleLabel",
          header: "Role / Jabatan",
          cell: (info) => {
            const item = info.row.original;
            return (
              <Badge
                variant={item.role === "SUPERADMIN" ? "default" : "secondary"}
              >
                {item.roleLabel}
              </Badge>
            );
          },
        }),
        userColumnHelper.display({
          id: "status",
          header: "Status Akun",
          cell: (info) => {
            const item = info.row.original;
            return (
              <Badge variant={item.isActive ? "default" : "destructive"}>
                {item.isActive ? "Aktif" : "Nonaktif"}
              </Badge>
            );
          },
        }),
        userColumnHelper.display({
          id: "actions",
          header: "Aksi",
          enableHiding: false,
          cell: (info) => {
            const item = info.row.original;
            const canEditThisUser =
              item.role !== "SUPERADMIN" || currentActorRole === "SUPERADMIN";

            if (!canEditThisUser) {
              return (
                <Badge variant="outline" className="text-[11px] text-muted-foreground">
                  Dilindungi
                </Badge>
              );
            }

            return (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1 bg-card"
                  >
                    <span>Kelola</span>
                    <MoreHorizontal className="size-3.5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem
                    onClick={() => {
                      setEditingUser(item);
                      setUserFormOpen(true);
                    }}
                  >
                    <Pencil className="size-4 text-primary" />
                    <span>Edit / Ubah Role</span>
                  </DropdownMenuItem>
                  {item.role !== "SUPERADMIN" && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => setDeletingUser(item)}
                      >
                        <Trash2 className="size-4" />
                        <span>Hapus Akun</span>
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            );
          },
        }),
      ]),
    [currentActorRole]
  );

  return (
    <div className="space-y-5">
      {/* Feedback Banners */}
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

      <Tabs defaultValue="roles" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList className="h-auto w-full flex-wrap justify-start gap-1 sm:w-fit sm:flex-nowrap">
            <TabsTrigger value="roles">
              <ShieldCheck className="size-4" />
              <span>Daftar Role &amp; Hak Akses ({roleData.totalCount})</span>
            </TabsTrigger>
            <TabsTrigger value="users">
              <Users className="size-4" />
              <span>Akun Panitia ({userData.totalCount})</span>
            </TabsTrigger>
            <TabsTrigger value="madrasah">
              <Building2 className="size-4" />
              <span>Profil Madrasah &amp; WA</span>
            </TabsTrigger>
          </TabsList>

          {canManageGuru && (
            <Button variant="outline" size="sm" asChild className="bg-card">
              <Link href="/admin/guru">
                <IdCard className="size-4 text-primary" />
                <span>Buka Master Data Guru</span>
              </Link>
            </Button>
          )}
        </div>

        {/* Tab 1: Manajemen Role Dinamis */}
        <TabsContent value="roles" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-foreground">
                Role Kepanitiaan SPMB Dinamis
              </p>
              <p className="text-xs text-muted-foreground">
                Buat role sebanyak yang dibutuhkan (Ketua, Sekretaris, Bendahara,
                Panitia 1/2/3, Anggota, dll.) beserta izin menunya masing-masing.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setEditingRole(null);
                setRoleFormOpen(true);
              }}
            >
              <Plus className="size-4" />
              <span>Buat Role Baru</span>
            </Button>
          </div>

          <DataTable
            columns={roleColumns}
            data={roleData.items}
            rowCount={roleData.totalCount}
            pagination={rolePagination}
            onPaginationChange={(updater: Updater<PaginationState>) =>
              setRolePagination((prev) =>
                typeof updater === "function" ? updater(prev) : updater
              )
            }
            sorting={roleSorting}
            onSortingChange={(updater: Updater<SortingState>) => {
              setRoleSorting((prev) =>
                typeof updater === "function" ? updater(prev) : updater
              );
              setRolePagination((prev) => ({ ...prev, pageIndex: 0 }));
            }}
            searchValue={roleSearchInput}
            onSearchChange={setRoleSearchInput}
            searchPlaceholder="Cari nama role, kode, atau deskripsi..."
            isLoading={isLoadingRoles}
            emptyMessage="Belum ada role panitia."
          />
        </TabsContent>

        {/* Tab 2: Akun Panitia */}
        <TabsContent value="users" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-foreground">
                Akun Login &amp; Penugasan Role Panitia
              </p>
              <p className="text-xs text-muted-foreground">
                Tautkan akun guru dari Master Data Guru atau buat akun petugas
                baru sesuai rolenya.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setEditingUser(null);
                setUserFormOpen(true);
              }}
            >
              <UserPlus className="size-4" />
              <span>Tambah Akun Panitia</span>
            </Button>
          </div>

          <DataTable
            columns={userColumns}
            data={userData.items}
            rowCount={userData.totalCount}
            pagination={userPagination}
            onPaginationChange={(updater: Updater<PaginationState>) =>
              setUserPagination((prev) =>
                typeof updater === "function" ? updater(prev) : updater
              )
            }
            sorting={userSorting}
            onSortingChange={(updater: Updater<SortingState>) => {
              setUserSorting((prev) =>
                typeof updater === "function" ? updater(prev) : updater
              );
              setUserPagination((prev) => ({ ...prev, pageIndex: 0 }));
            }}
            searchValue={userSearchInput}
            onSearchChange={setUserSearchInput}
            searchPlaceholder="Cari nama, email, atau role..."
            isLoading={isLoadingUsers}
            emptyMessage="Belum ada akun panitia."
            filterToolbar={
              <Select
                value={userRoleFilter}
                onValueChange={(value) => {
                  setUserRoleFilter(value);
                  setUserPagination((prev) => ({ ...prev, pageIndex: 0 }));
                }}
              >
                <SelectTrigger className="w-full bg-card sm:w-[210px]">
                  <SelectValue placeholder="Filter role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua Role</SelectItem>
                  <SelectItem value="SUPERADMIN">Superadmin</SelectItem>
                  {userData.roleOptions.map((roleItem) => (
                    <SelectItem key={roleItem.id} value={roleItem.id}>
                      {roleItem.nama}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            }
          />
        </TabsContent>

        {/* Tab 3: Profil Madrasah & Kontak WA */}
        <TabsContent value="madrasah" className="space-y-4">
          <MadrasahSettingsForm
            initialSettings={initialSettings}
            onSaved={() => {
              setFeedbackSuccess(
                "Profil Madrasah & nomor WhatsApp panitia berhasil diperbarui."
              );
            }}
          />
        </TabsContent>
      </Tabs>

      {/* Dialog Role */}
      <RoleFormDialog
        open={roleFormOpen}
        onOpenChange={setRoleFormOpen}
        editingItem={editingRole}
        onSaved={(msg) => {
          setFeedbackSuccess(msg);
          refreshBoth();
          void swalSuccess("Role Panitia Tersimpan!", msg);
        }}
      />

      {/* Dialog User */}
      <UserFormDialog
        open={userFormOpen}
        onOpenChange={setUserFormOpen}
        editingItem={editingUser}
        roleOptions={userData.roleOptions}
        unlinkedGurus={userData.unlinkedGurus}
        onSaved={(msg) => {
          setFeedbackSuccess(msg);
          refreshBoth();
          void swalSuccess("Akun Panitia Tersimpan!", msg);
        }}
      />

      {/* Confirm Delete Role */}
      <AlertDialog
        open={Boolean(deletingRole)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setDeletingRole(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Role Panitia?</AlertDialogTitle>
            <AlertDialogDescription>
              Role{" "}
              <span className="font-semibold text-foreground">
                {deletingRole?.nama}
              </span>{" "}
              akan dihapus permanen. Pastikan tidak ada akun yang sedang memakai
              role ini.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeleting}
              onClick={handleConfirmDeleteRole}
            >
              {isDeleting ? "Menghapus..." : "Ya, Hapus Role"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirm Delete User */}
      <AlertDialog
        open={Boolean(deletingUser)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setDeletingUser(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Akun Panitia?</AlertDialogTitle>
            <AlertDialogDescription>
              Akun{" "}
              <span className="font-semibold text-foreground">
                {deletingUser?.name} ({deletingUser?.email})
              </span>{" "}
              akan dihapus. Jika akun sudah memiliki riwayat Audit Log, gunakan
              opsi Nonaktifkan Akun.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeleting}
              onClick={handleConfirmDeleteUser}
            >
              {isDeleting ? "Menghapus..." : "Ya, Hapus Akun"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
