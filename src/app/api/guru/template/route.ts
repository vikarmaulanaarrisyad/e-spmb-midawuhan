import { NextResponse } from "next/server";
import { auth, getAuthorizedAdminUser, isAdminRole } from "@/lib/auth";
import { generateGuruTemplateWorkbookBuffer } from "@/features/guru/service";

/**
 * API Route untuk mengunduh Template Excel (.xlsx) Import Master Data Guru.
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

  const adminUser = await getAuthorizedAdminUser("GURU_MANAGE");
  if (!adminUser) {
    return NextResponse.json(
      {
        success: false,
        error: "Akses ditolak. Anda tidak memiliki izin Master Data Guru.",
      },
      { status: 403 }
    );
  }

  try {
    const { buffer, filename } = await generateGuruTemplateWorkbookBuffer();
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
    console.error("[GET /api/guru/template] Error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal membuat file template Excel Guru." },
      { status: 500 }
    );
  }
}
