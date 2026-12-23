import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth, getAuthorizedAdminUser, isAdminRole } from "@/lib/auth";
import { canViewAllPendaftar } from "@/lib/permissions";
import { generateAcceptedPendaftarExcelBuffer } from "@/features/verifikasi/service";

const exportExcelQuerySchema = z.object({
  gelombangId: z.string().trim().max(64).optional(),
  kelas: z.string().trim().max(30).optional(),
  lembaga: z.enum(["ALL", "UNASSIGNED", "MI_01", "MI_02"]).optional(),
});

/**
 * API Route untuk mengunduh data calon murid berstatus `DITERIMA`
 * dalam format `.xlsx` (siap olah untuk EMIS Kemenag / RDM).
 */
export async function GET(request: NextRequest): Promise<Response> {
  // Wajib cek sesi & izin export di baris paling atas
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json(
      { success: false, error: "Autentikasi diperlukan." },
      { status: 401 }
    );
  }

  if (!isAdminRole(session.user.role)) {
    return NextResponse.json(
      { success: false, error: "Akses ditolak." },
      { status: 403 }
    );
  }

  const adminUser = await getAuthorizedAdminUser("EXPORT_EXCEL");
  if (!adminUser) {
    return NextResponse.json(
      {
        success: false,
        error: "Akses ditolak. Role Anda tidak memiliki izin export Excel.",
      },
      { status: 403 }
    );
  }

  try {
    const parsedQuery = exportExcelQuerySchema.safeParse({
      gelombangId:
        request.nextUrl.searchParams.get("gelombangId") || undefined,
      kelas: request.nextUrl.searchParams.get("kelas") || undefined,
      lembaga: request.nextUrl.searchParams.get("lembaga") || undefined,
    });

    if (!parsedQuery.success) {
      return NextResponse.json(
        {
          success: false,
          error:
            parsedQuery.error.issues[0]?.message ??
            "Parameter filter export tidak valid.",
        },
        { status: 400 }
      );
    }

    const scopeUserId = canViewAllPendaftar(
      adminUser.role,
      adminUser.permissions
    )
      ? undefined
      : adminUser.id;

    const { buffer, filename } = await generateAcceptedPendaftarExcelBuffer(
      parsedQuery.data.gelombangId,
      adminUser.id,
      parsedQuery.data.kelas,
      parsedQuery.data.lembaga,
      scopeUserId
    );

    const body = new Uint8Array(buffer);

    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": String(body.byteLength),
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error: unknown) {
    console.error("[GET /api/export/excel] Error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal membuat file Excel." },
      { status: 500 }
    );
  }
}
