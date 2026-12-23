import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth, getAuthorizedAdminUser, isAdminRole } from "@/lib/auth";
import {
  ALLOWED_MIME_TYPES,
  getFileStreamFromDrive,
  type AllowedMimeType,
} from "@/lib/google-drive";
import {
  canReadPendaftarTable,
  canViewAllPendaftar,
} from "@/lib/permissions";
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
  // 1. Wajib verifikasi sesi & izin Admin/Panitia di baris paling atas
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

  const adminUser = await getAuthorizedAdminUser();
  if (
    !adminUser ||
    !canReadPendaftarTable(adminUser.role, adminUser.permissions)
  ) {
    return NextResponse.json(
      {
        success: false,
        error: "Akses ditolak. Role Anda tidak memiliki izin pratinjau berkas.",
      },
      { status: 403 }
    );
  }

  const rawParams = await context.params;
  const parsedId = z.string().trim().min(1).max(64).safeParse(rawParams.id);
  if (!parsedId.success) {
    return NextResponse.json(
      { success: false, error: "ID dokumen tidak valid." },
      { status: 400 }
    );
  }
  const id = parsedId.data;

  try {
    const dokumen = await prisma.dokumenPendaftar.findUnique({
      where: { id },
      select: {
        id: true,
        namaFile: true,
        mimeType: true,
        ukuranByte: true,
        driveFileId: true,
        pendaftar: {
          select: {
            penanggungJawabId: true,
          },
        },
      },
    });

    if (!dokumen) {
      return NextResponse.json(
        { success: false, error: "Dokumen tidak ditemukan." },
        { status: 404 }
      );
    }

    if (
      !canViewAllPendaftar(adminUser.role, adminUser.permissions) &&
      dokumen.pendaftar.penanggungJawabId !== adminUser.id
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Akses ditolak. Berkas ini bukan milik pendaftar tanggung jawab Anda.",
        },
        { status: 403 }
      );
    }

    if (dokumen.driveFileId.startsWith("SIMULASI_")) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Berkas ini adalah data simulasi seed sehingga tidak memiliki file fisik di Google Drive.",
        },
        { status: 404 }
      );
    }

    const driveFile = await getFileStreamFromDrive(dokumen.driveFileId);
    const isDownload = request.nextUrl.searchParams.get("download") === "1";
    const resolvedFileName = dokumen.namaFile || driveFile.fileName;
    const candidateMime = dokumen.mimeType || driveFile.mimeType;
    const isAllowedMime = (ALLOWED_MIME_TYPES as readonly string[]).includes(
      candidateMime
    );
    const resolvedMimeType: string = isAllowedMime
      ? (candidateMime as AllowedMimeType)
      : "application/octet-stream";

    const headers = new Headers({
      "Content-Type": resolvedMimeType,
      "Content-Disposition": buildContentDisposition(
        resolvedFileName,
        isDownload || !isAllowedMime ? "attachment" : "inline"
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
