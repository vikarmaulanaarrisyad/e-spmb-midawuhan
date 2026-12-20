import * as React from "react";
import { redirect } from "next/navigation";
import { PendaftarVerificationView } from "@/features/verifikasi/components/pendaftar-verification-view";
import { getPendaftarTableData } from "@/features/verifikasi/service";
import { auth, isAdminRole } from "@/lib/auth";
import { AdminPageTemplate } from "@/components/templates/admin-page-template";

async function PendaftarPageContent() {
  const session = await auth();
  if (!session?.user || !isAdminRole(session.user.role)) {
    redirect("/login");
  }

  const initialData = await getPendaftarTableData({
    page: 1,
    pageSize: 10,
    search: "",
    status: "ALL",
    gelombangId: "ALL",
    sortBy: "createdAt",
    sortOrder: "desc",
  });

  return (
    <PendaftarVerificationView
      initialData={initialData}
      userRole={session.user.role}
      defaultStatusFilter="ALL"
    />
  );
}

export default function AdminPendaftarPage() {
  return (
    <AdminPageTemplate
      title="Data Pendaftar & Verifikasi"
      description="Kelola data calon murid baru, periksa berkas di tampilan split-view, perbarui status, kirim notifikasi WhatsApp, dan ekspor data EMIS/RDM."
      breadcrumbs={[{ label: "Data Pendaftar" }]}
    >
      <React.Suspense
        fallback={
          <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
            Memuat data pendaftar SPMB...
          </div>
        }
      >
        <PendaftarPageContent />
      </React.Suspense>
    </AdminPageTemplate>
  );
}
