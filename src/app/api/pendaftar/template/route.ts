import { NextResponse } from "next/server";
import { auth, getAuthorizedAdminUser, isAdminRole } from "@/lib/auth";
import { generatePendaftarTemplateWorkbookBuffer } from "@/features/pendaftar-admin/excel";

/**
 * API Route untuk mengunduh Template Excel (.xlsx) Input Calon Murid Format EMIS 4.0 & KK.
 */
export async function GET(): Promise<Response> {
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

  const adminUser = await getAuthorizedAdminUser("PENDAFTAR_WRITE");
  if (!adminUser) {
    return NextResponse.json(
      {
        success: false,
        error: "Akses ditolak. Anda tidak memiliki izin input data calon murid.",
      },
      { status: 403 }
    );
  }

  try {
    const { buffer, filename } = await generatePendaftarTemplateWorkbookBuffer();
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
    console.error("[GET /api/pendaftar/template] Error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal membuat template Excel murid baru." },
      { status: 500 }
    );
  }
}
