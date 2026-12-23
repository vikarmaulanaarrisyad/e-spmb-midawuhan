import * as React from "react";
import { redirect } from "next/navigation";
import { logoutAction } from "@/features/auth/actions";
import { getAuthorizedAdminUser } from "@/lib/auth";
import { AdminFooter } from "@/components/organisms/admin-footer";
import { AdminHeader } from "@/components/organisms/admin-header";
import { AdminSidebar } from "@/components/organisms/admin-sidebar";

async function AdminProtectedShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const adminUser = await getAuthorizedAdminUser();

  if (!adminUser) {
    redirect("/login");
  }

  const sidebarUser = {
    name: adminUser.name,
    email: adminUser.email,
    role: adminUser.role,
    roleLabel: adminUser.roleLabel,
    permissions: adminUser.permissions,
  };

  return (
    <div className="min-h-screen bg-background print:min-h-0">
      <AdminSidebar
        user={sidebarUser}
        onSignOut={logoutAction}
        showMobileHeader={false}
      />
      <div className="flex min-h-screen min-w-0 flex-col overflow-x-hidden lg:pl-64 print:min-h-0 print:overflow-visible print:pl-0">
        <AdminHeader user={sidebarUser} onSignOut={logoutAction} />
        <div className="flex-1">{children}</div>
        <AdminFooter />
      </div>
    </div>
  );
}

export default function AdminGroupLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
          Memverifikasi sesi panitia...
        </div>
      }
    >
      <AdminProtectedShell>{children}</AdminProtectedShell>
    </React.Suspense>
  );
}
