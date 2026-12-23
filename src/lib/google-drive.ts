import { google, type drive_v3 } from "googleapis";
import { Readable } from "node:stream";
import { env } from "@/lib/env";

const DRIVE_FOLDER_MIME = "application/vnd.google-apps.folder";
const DRIVE_SCOPES = ["https://www.googleapis.com/auth/drive.file", "https://www.googleapis.com/auth/drive"];

export const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB sesuai RULES.md
export const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "application/pdf",
] as const;

export type AllowedMimeType = (typeof ALLOWED_MIME_TYPES)[number];

export interface UploadFileToDriveInput {
  folderId: string;
  fileName: string;
  mimeType: AllowedMimeType;
  body: Buffer | Uint8Array | Readable;
}

export interface ReplaceFileInDriveInput extends UploadFileToDriveInput {
  oldFileId?: string | null;
}

export interface UploadedDriveFile {
  driveFileId: string;
  name: string;
  mimeType: string;
  size: number;
}

export interface DriveFileStreamResult {
  stream: ReadableStream<Uint8Array>;
  fileName: string;
  mimeType: string;
  size: number | null;
}

let cachedDriveClient: drive_v3.Drive | null = null;

/**
 * Menginisialisasi client Google Drive API v3 menggunakan Service Account.
 */
function getDriveClient(): drive_v3.Drive {
  if (cachedDriveClient) {
    return cachedDriveClient;
  }

  const auth = new google.auth.JWT({
    email: env.GOOGLE_CLIENT_EMAIL,
    key: env.GOOGLE_PRIVATE_KEY,
    scopes: DRIVE_SCOPES,
  });

  cachedDriveClient = google.drive({ version: "v3", auth });
  return cachedDriveClient;
}

/**
 * Melakukan escape karakter khusus untuk parameter query `q` Google Drive API.
 */
function escapeDriveQueryValue(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

/**
 * Membersihkan nama folder/file agar aman dan rapi di Google Drive.
 */
function sanitizeSegment(value: string, replaceSpacesWithUnderscore = false): string {
  const cleaned = value
    .replace(/[/\\?%*:|"<>]/g, "-")
    .trim()
    .replace(/\s+/g, replaceSpacesWithUnderscore ? "_" : " ");

  return cleaned.length > 0 ? cleaned : "TANPA_NAMA";
}

const subfolderInFlight = new Map<string, Promise<{ id: string; created: boolean }>>();

/**
 * Mencari subfolder di dalam parentId; jika belum ada, membuat subfolder baru (bersifat private).
 * Mengantrekan pembuatan folder dengan kunci parentId+nama agar paralelisme tidak membuat folder ganda.
 */
async function findOrCreateSubfolderWithStatus(
  drive: drive_v3.Drive,
  parentId: string,
  folderName: string
): Promise<{ id: string; created: boolean }> {
  const lockKey = `${parentId}::${folderName}`;
  const inFlight = subfolderInFlight.get(lockKey);
  if (inFlight) {
    return inFlight;
  }

  const task = (async (): Promise<{ id: string; created: boolean }> => {
    const escapedName = escapeDriveQueryValue(folderName);
    const escapedParent = escapeDriveQueryValue(parentId);

    const listResponse = await drive.files.list({
      q: `name = '${escapedName}' and '${escapedParent}' in parents and mimeType = '${DRIVE_FOLDER_MIME}' and trashed = false`,
      fields: "files(id, name)",
      pageSize: 1,
      supportsAllDrives: true,
      includeItemsFromAllDrives: true,
    });

    const existingFolderId = listResponse.data.files?.[0]?.id;
    if (existingFolderId) {
      return { id: existingFolderId, created: false };
    }

    const createResponse = await drive.files.create({
      requestBody: {
        name: folderName,
        mimeType: DRIVE_FOLDER_MIME,
        parents: [parentId],
      },
      fields: "id",
      supportsAllDrives: true,
    });

    const createdId = createResponse.data.id;
    if (!createdId) {
      throw new Error(`Gagal membuat folder '${folderName}' di Google Drive.`);
    }

    return { id: createdId, created: true };
  })();

  subfolderInFlight.set(lockKey, task);
  try {
    return await task;
  } finally {
    subfolderInFlight.delete(lockKey);
  }
}

/**
 * Mendapatkan atau membuat struktur folder pendaftar beserta status apakah folder baru dibuat.
 */
export async function getOrCreateApplicantFolderWithStatus(
  tahunAjaran: string,
  noPendaftaran: string,
  namaSiswa: string
): Promise<{ folderId: string; created: boolean }> {
  const drive = getDriveClient();

  const safeTahunAjaran = sanitizeSegment(tahunAjaran);
  const safeNoPendaftaran = sanitizeSegment(noPendaftaran, true);
  const safeNamaSiswa = sanitizeSegment(namaSiswa, true).toUpperCase();

  const tahunFolder = await findOrCreateSubfolderWithStatus(
    drive,
    env.GOOGLE_DRIVE_ROOT_FOLDER_ID,
    safeTahunAjaran
  );

  const applicantFolderName = `${safeNoPendaftaran}_${safeNamaSiswa}`;
  const applicantFolder = await findOrCreateSubfolderWithStatus(
    drive,
    tahunFolder.id,
    applicantFolderName
  );

  return { folderId: applicantFolder.id, created: applicantFolder.created };
}

/**
 * Mendapatkan atau membuat struktur folder pendaftar di Google Drive:
 * `ROOT_FOLDER / {TAHUN_AJARAN} / {NO_PENDAFTARAN}_{NAMA_SISWA}`
 */
export async function getOrCreateApplicantFolder(
  tahunAjaran: string,
  noPendaftaran: string,
  namaSiswa: string
): Promise<string> {
  const result = await getOrCreateApplicantFolderWithStatus(
    tahunAjaran,
    noPendaftaran,
    namaSiswa
  );
  return result.folderId;
}

/**
 * Mengonversi payload body menjadi stream Node.js `Readable` sekaligus memvalidasi ukuran buffer jika tersedia.
 */
function toUploadStream(body: Buffer | Uint8Array | Readable): Readable {
  if (body instanceof Readable) {
    return body;
  }

  if (body.byteLength > MAX_FILE_SIZE_BYTES) {
    throw new Error("Ukuran file melebihi batas maksimal 2 MB.");
  }

  return Readable.from(body);
}

/**
 * Mengunggah file dokumen ke folder Google Drive pendaftar (bersifat private).
 */
export async function uploadFileToDrive(
  input: UploadFileToDriveInput
): Promise<UploadedDriveFile> {
  if (!ALLOWED_MIME_TYPES.includes(input.mimeType)) {
    throw new Error(
      "Tipe file tidak diizinkan. Gunakan format JPEG, PNG, atau PDF."
    );
  }

  const drive = getDriveClient();
  const safeFileName = sanitizeSegment(input.fileName);
  const mediaStream = toUploadStream(input.body);

  const response = await drive.files.create({
    requestBody: {
      name: safeFileName,
      parents: [input.folderId],
    },
    media: {
      mimeType: input.mimeType,
      body: mediaStream,
    },
    fields: "id, name, mimeType, size",
    supportsAllDrives: true,
  });

  const driveFileId = response.data.id;
  if (!driveFileId) {
    throw new Error("Gagal mengunggah file ke Google Drive.");
  }

  const parsedSize = response.data.size ? Number(response.data.size) : 0;

  return {
    driveFileId,
    name: response.data.name ?? safeFileName,
    mimeType: response.data.mimeType ?? input.mimeType,
    size: Number.isFinite(parsedSize) ? parsedSize : 0,
  };
}

/**
 * Menghapus file dari Google Drive berdasarkan fileId.
 * Mengabaikan error 404 agar idempotent saat file sudah tidak ada.
 */
export async function deleteFileFromDrive(fileId: string): Promise<void> {
  if (!fileId) {
    return;
  }

  const drive = getDriveClient();

  try {
    await drive.files.delete({
      fileId,
      supportsAllDrives: true,
    });
  } catch (error: unknown) {
    let statusCode: number | undefined;
    if (typeof error === "object" && error !== null) {
      const errObj = error as {
        code?: unknown;
        status?: unknown;
        response?: { status?: unknown };
      };
      const candidate =
        errObj.code ?? errObj.status ?? errObj.response?.status;
      if (candidate !== undefined) {
        statusCode = Number(candidate);
      }
    }

    if (statusCode === 404) {
      return;
    }

    throw error;
  }
}

/**
 * Mengganti file di Google Drive: mengunggah file baru terlebih dahulu,
 * lalu menghapus file lama jika `oldFileId` tersedia.
 */
export async function replaceFileInDrive(
  input: ReplaceFileInDriveInput
): Promise<UploadedDriveFile> {
  const uploaded = await uploadFileToDrive({
    folderId: input.folderId,
    fileName: input.fileName,
    mimeType: input.mimeType,
    body: input.body,
  });

  if (input.oldFileId && input.oldFileId !== uploaded.driveFileId) {
    await deleteFileFromDrive(input.oldFileId);
  }

  return uploaded;
}

/**
 * Mengambil stream file private dari Google Drive untuk diteruskan melalui API Proxy.
 */
export async function getFileStreamFromDrive(
  fileId: string
): Promise<DriveFileStreamResult> {
  const drive = getDriveClient();

  const [metaResponse, mediaResponse] = await Promise.all([
    drive.files.get({
      fileId,
      fields: "id, name, mimeType, size",
      supportsAllDrives: true,
    }),
    drive.files.get(
      {
        fileId,
        alt: "media",
        supportsAllDrives: true,
      },
      { responseType: "stream" }
    ),
  ]);

  const nodeStream = mediaResponse.data as Readable;
  const webStream = Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>;

  const rawSize = metaResponse.data.size;
  const parsedSize = rawSize ? Number(rawSize) : null;

  return {
    stream: webStream,
    fileName: metaResponse.data.name ?? "dokumen",
    mimeType: metaResponse.data.mimeType ?? "application/octet-stream",
    size: parsedSize !== null && Number.isFinite(parsedSize) ? parsedSize : null,
  };
}
