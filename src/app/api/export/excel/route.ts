import { NextRequest, NextResponse } from "next/server";
import { auth, getAuthorizedAdminUser, isAdminRole } from "@/lib/auth";
import { generateAcceptedPendaftarExcelBuffer } from "@/features/verifikasi/service";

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
    const rawGelombangId = request.nextUrl.searchParams.get("gelombangId")?.trim();
    const rawKelas = request.nextUrl.searchParams.get("kelas")?.trim();
    const gelombangId = rawGelombangId || undefined;
    const kelas = rawKelas || undefined;

    const { buffer, filename } = await generateAcceptedPendaftarExcelBuffer(
      gelombangId,
      adminUser.id,
      kelas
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
