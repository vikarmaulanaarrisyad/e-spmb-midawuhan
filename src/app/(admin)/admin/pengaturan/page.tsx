import * as React from "react";
import { redirect } from "next/navigation";
import { PengaturanView } from "@/features/pengaturan/components/pengaturan-view";
import {
  getMadrasahSettings,
  getRoleTableData,
  getUserTableData,
} from "@/features/pengaturan/service";
import { getAuthorizedAdminUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { AdminPageTemplate } from "@/components/templates/admin-page-template";

async function PengaturanPageContent() {
  const adminUser = await getAuthorizedAdminUser();
  if (!adminUser) {
    redirect("/login");
  }

  if (
    !hasPermission(adminUser.role, adminUser.permissions, "ROLE_USER_MANAGE")
  ) {
    redirect("/admin");
  }

  const [initialRoles, initialUsers, initialSettings] = await Promise.all([
    getRoleTableData({
      page: 1,
      pageSize: 10,
      search: "",
      sortBy: "nama",
      sortOrder: "asc",
    }),
    getUserTableData({
      page: 1,
      pageSize: 10,
      search: "",
      rolePanitiaId: "ALL",
      sortBy: "createdAt",
      sortOrder: "desc",
    }),
    getMadrasahSettings(),
  ]);

  const canManageGuru = hasPermission(
    adminUser.role,
    adminUser.permissions,
    "GURU_MANAGE"
  );

  return (
    <PengaturanView
      initialRoles={initialRoles}
      initialUsers={initialUsers}
      initialSettings={initialSettings}
      canManageGuru={canManageGuru}
      currentActorRole={adminUser.role}
    />
  );
}

export default function AdminPengaturanPage() {
  return (
    <AdminPageTemplate
      title="Role & Akun Panitia SPMB"
      description="Buat dan kelola role kepanitiaan dinamis (Ketua, Sekretaris, Bendahara, Panitia 1/2/3, Anggota) beserta hak akses dan akun loginnya."
      breadcrumbs={[{ label: "Role & Akun Panitia" }]}
    >
      <React.Suspense
        fallback={
          <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
            Memuat manajemen role &amp; akun panitia...
          </div>
        }
      >
        <PengaturanPageContent />
      </React.Suspense>
    </AdminPageTemplate>
  );
}
