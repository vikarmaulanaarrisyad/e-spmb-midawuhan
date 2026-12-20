import * as React from "react";
import { redirect } from "next/navigation";
import { logoutAction } from "@/features/auth/actions";
import { auth, isAdminRole } from "@/lib/auth";
import { AdminFooter } from "@/components/organisms/admin-footer";
import { AdminHeader } from "@/components/organisms/admin-header";
import { AdminSidebar } from "@/components/organisms/admin-sidebar";

async function AdminProtectedShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user || !isAdminRole(session.user.role)) {
    redirect("/login");
  }

  const sidebarUser = {
    name: session.user.name,
    email: session.user.email,
    role: session.user.role,
  };

  return (
    <div className="min-h-screen bg-background">
      <AdminSidebar
        user={sidebarUser}
        onSignOut={logoutAction}
        showMobileHeader={false}
      />
      <div className="flex min-h-screen min-w-0 flex-col overflow-x-hidden lg:pl-64">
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
