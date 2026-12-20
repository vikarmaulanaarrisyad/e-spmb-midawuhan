import { NextRequest, NextResponse } from "next/server";
import { auth, isAdminRole } from "@/lib/auth";
import { getFileStreamFromDrive } from "@/lib/google-drive";
import { prisma } from "@/lib/prisma";

function buildContentDisposition(
  fileName: string,
  dispositionType: "inline" | "attachment"
): string {
  const asciiSafe = fileName.replace(/[^\x20-\x7E]/g, "_").replace(/"/g, "");
  const encoded = encodeURIComponent(fileName);
  return `${dispositionType}; filename="${asciiSafe}"; filename*=UTF-8''${encoded}`;
}

/**
 * API Proxy Private untuk melakukan streaming dokumen pendaftar dari Google Drive.
 * Hanya dapat diakses oleh Admin/Panitia yang terautentikasi (`SUPERADMIN` / `PANITIA`).
 */
export async function GET(
  request: NextRequest,
  context: RouteContext<"/api/dokumen/[id]">
): Promise<Response> {
  // 1. Wajib verifikasi sesi & role Admin/Panitia di baris paling atas
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json(
      { success: false, error: "Autentikasi diperlukan." },
      { status: 401 }
    );
  }

  if (!isAdminRole(session.user.role)) {
    return NextResponse.json(
      { success: false, error: "Akses ditolak. Hanya Admin/Panitia yang diizinkan." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  if (!id || id.trim().length === 0) {
    return NextResponse.json(
      { success: false, error: "ID dokumen tidak valid." },
      { status: 400 }
    );
  }

  try {
    const dokumen = await prisma.dokumenPendaftar.findUnique({
      where: { id },
      select: {
        id: true,
        namaFile: true,
        mimeType: true,
        ukuranByte: true,
        driveFileId: true,
      },
    });

    if (!dokumen) {
      return NextResponse.json(
        { success: false, error: "Dokumen tidak ditemukan." },
        { status: 404 }
      );
    }

    const driveFile = await getFileStreamFromDrive(dokumen.driveFileId);
    const isDownload = request.nextUrl.searchParams.get("download") === "1";
    const resolvedFileName = dokumen.namaFile || driveFile.fileName;
    const resolvedMimeType = dokumen.mimeType || driveFile.mimeType;

    const headers = new Headers({
      "Content-Type": resolvedMimeType,
      "Content-Disposition": buildContentDisposition(
        resolvedFileName,
        isDownload ? "attachment" : "inline"
      ),
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    });

    const contentLength = driveFile.size ?? dokumen.ukuranByte;
    if (contentLength > 0) {
      headers.set("Content-Length", String(contentLength));
    }

    return new Response(driveFile.stream, {
      status: 200,
      headers,
    });
  } catch (error: unknown) {
    const statusCode =
      typeof error === "object" && error !== null && "code" in error
        ? Number((error as { code?: unknown }).code)
        : undefined;

    if (statusCode === 404) {
      return NextResponse.json(
        { success: false, error: "File tidak ditemukan di penyimpanan." },
        { status: 404 }
      );
    }

    console.error("[GET /api/dokumen/[id]] Gagal melakukan streaming dokumen:", error);
    return NextResponse.json(
      { success: false, error: "Gagal memuat dokumen dari server." },
      { status: 500 }
    );
  }
}
