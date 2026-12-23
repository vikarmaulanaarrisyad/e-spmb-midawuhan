import { connection } from "next/server";
import type {
  JenisDokumen,
  JenisKelamin,
  StatusDokumen,
  StatusPendaftaran,
} from "@/generated/prisma/client";
import { assertValidDocumentSignature } from "@/lib/file-signature";
import {
  ALLOWED_MIME_TYPES,
  deleteFileFromDrive,
  getOrCreateApplicantFolderWithStatus,
  uploadFileToDrive,
  type AllowedMimeType,
} from "@/lib/google-drive";
import {
  applyWaliResubmitTransaction,
  countQuotaUsageByGelombangId,
  createPendaftarWithDokumen,
  findActiveGelombangForRegistration,
  findLastNomorPendaftaranByPrefix,
  findPendaftarByNik,
  findPendaftarForWaliResubmit,
  findPendaftarStatusByNomorAndIdentity,
  type CreateDokumenDbInput,
  type PendaftarPublicRecord,
} from "@/features/pendaftaran/repository";
import {
  MAX_PENDAFTARAN_FILE_BYTES,
  type CekStatusInput,
  type PendaftaranBiodataInput,
  type PendaftaranFilesInput,
} from "@/features/pendaftaran/schema";

export interface PublicWaveInfo {
  isOpenForRegistration: boolean;
  closedReason:
    | "NONE"
    | "NO_ACTIVE_WAVE"
    | "NOT_STARTED"
    | "CLOSED"
    | "QUOTA_FULL";
  wave: {
    id: string;
    nama: string;
    tahunAjaran: string;
    tanggalMulai: string;
    tanggalSelesai: string;
    kuota: number;
    terisiKuota: number;
    sisaKuota: number;
    deskripsi: string | null;
  } | null;
}

export interface PendaftaranReceiptDocument {
  id: string;
  jenis: JenisDokumen;
  namaFile: string;
  mimeType: string;
  ukuranByte: number;
  status: StatusDokumen;
  catatan: string | null;
}

export interface PendaftaranReceiptData {
  id: string;
  nomorPendaftaran: string;
  namaLengkap: string;
  nik: string;
  nisn: string | null;
  tempatLahir: string;
  tanggalLahir: string;
  jenisKelamin: JenisKelamin;
  asalSekolah: string | null;
  alamat: string;
  namaAyah: string;
  namaIbu: string;
  namaWali: string | null;
  noHpWa: string;
  status: StatusPendaftaran;
  catatanVerifikasi: string | null;
  isDaftarUlang: boolean;
  tanggalDaftarUlang: string | null;
  lembagaTujuan: "MI_01" | "MI_02" | null;
  kelasPenempatan: string | null;
  nisMadrasah: string | null;
  catatanDaftarUlang: string | null;
  ruangTesAkademik: string | null;
  noPesertaTes: string | null;
  jadwalTesAkademik: string | null;
  verifiedAt: string | null;
  createdAt: string;
  gelombang: {
    id: string;
    nama: string;
    tahunAjaran: string;
  };
  dokumen: PendaftaranReceiptDocument[];
}

interface PreparedUploadDocument {
  jenis: JenisDokumen;
  filePrefix: string;
  originalName: string;
  mimeType: AllowedMimeType;
  buffer: Buffer;
}

function maskNikForPublicResponse(nik: string): string {
  if (nik.length !== 16) {
    return nik;
  }
  return `${nik.slice(0, 6)}••••••${nik.slice(12)}`;
}

function toReceiptData(record: PendaftarPublicRecord): PendaftaranReceiptData {
  return {
    id: record.id,
    nomorPendaftaran: record.nomorPendaftaran,
    namaLengkap: record.namaLengkap,
    nik: maskNikForPublicResponse(record.nik),
    nisn: record.nisn,
    tempatLahir: record.tempatLahir,
    tanggalLahir: record.tanggalLahir.toISOString(),
    jenisKelamin: record.jenisKelamin,
    asalSekolah: record.asalSekolah,
    alamat: record.alamat,
    namaAyah: record.namaAyah,
    namaIbu: record.namaIbu,
    namaWali: record.namaWali,
    noHpWa: record.noHpWa,
    status: record.status,
    catatanVerifikasi: record.catatanVerifikasi,
    isDaftarUlang: record.isDaftarUlang,
    tanggalDaftarUlang: record.tanggalDaftarUlang
      ? record.tanggalDaftarUlang.toISOString()
      : null,
    lembagaTujuan: record.lembagaTujuan,
    kelasPenempatan: record.kelasPenempatan,
    nisMadrasah: record.nisMadrasah,
    catatanDaftarUlang: record.catatanDaftarUlang,
    ruangTesAkademik: record.ruangTesAkademik,
    noPesertaTes: record.noPesertaTes,
    jadwalTesAkademik: record.jadwalTesAkademik,
    verifiedAt: record.verifiedAt ? record.verifiedAt.toISOString() : null,
    createdAt: record.createdAt.toISOString(),
    gelombang: record.gelombang,
    dokumen: record.dokumen,
  };
}

function getExtensionFromMime(mimeType: AllowedMimeType): string {
  switch (mimeType) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "application/pdf":
      return "pdf";
  }
}

function normalizeWhatsappNumber(raw: string): string {
  const cleaned = raw.replace(/[\s-]/g, "");
  if (cleaned.startsWith("+62")) {
    return `0${cleaned.slice(3)}`;
  }
  if (cleaned.startsWith("62")) {
    return `0${cleaned.slice(2)}`;
  }
  return cleaned;
}

function extractRegistrationYear(tahunAjaran: string): string {
  const match = tahunAjaran.match(/^(\d{4})\//);
  return match?.[1] ?? String(new Date().getFullYear());
}

async function generateUniqueNomorPendaftaran(
  tahunAjaran: string
): Promise<string> {
  const year = extractRegistrationYear(tahunAjaran);
  const prefix = `SPMB-${year}-`;
  const lastNomor = await findLastNomorPendaftaranByPrefix(prefix);

  let nextSequence = 1;
  if (lastNomor) {
    const parts = lastNomor.split("-");
    const lastDigits = Number(parts[2]);
    if (Number.isFinite(lastDigits) && lastDigits >= 1) {
      nextSequence = lastDigits + 1;
    }
  }

  return `${prefix}${String(nextSequence).padStart(4, "0")}`;
}

async function prepareDocument(
  file: File,
  jenis: JenisDokumen,
  filePrefix: string,
  label: string
): Promise<PreparedUploadDocument> {
  if (!(ALLOWED_MIME_TYPES as readonly string[]).includes(file.type)) {
    throw new Error(
      `${label}: Format file tidak diizinkan. Gunakan JPG, PNG, atau PDF.`
    );
  }

  if (file.size <= 0 || file.size > MAX_PENDAFTARAN_FILE_BYTES) {
    throw new Error(`${label}: Ukuran file wajib antara 1 byte hingga 2 MB.`);
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (buffer.byteLength > MAX_PENDAFTARAN_FILE_BYTES) {
    throw new Error(`${label}: Ukuran file melebihi batas maksimal 2 MB.`);
  }

  assertValidDocumentSignature(buffer, file.type as AllowedMimeType, label);

  return {
    jenis,
    filePrefix,
    originalName: file.name,
    mimeType: file.type as AllowedMimeType,
    buffer,
  };
}

/**
 * Mengambil informasi gelombang pendaftaran aktif dan status kuota untuk halaman publik.
 */
export async function getPublicRegistrationWaveInfo(): Promise<PublicWaveInfo> {
  await connection();
  const wave = await findActiveGelombangForRegistration();
  if (!wave) {
    return {
      isOpenForRegistration: false,
      closedReason: "NO_ACTIVE_WAVE",
      wave: null,
    };
  }

  const terisiKuota = await countQuotaUsageByGelombangId(wave.id);
  const sisaKuota = Math.max(0, wave.kuota - terisiKuota);
  const now = new Date();

  let closedReason: PublicWaveInfo["closedReason"] = "NONE";
  if (now < wave.tanggalMulai) {
    closedReason = "NOT_STARTED";
  } else if (now > wave.tanggalSelesai) {
    closedReason = "CLOSED";
  } else if (sisaKuota <= 0) {
    closedReason = "QUOTA_FULL";
  }

  return {
    isOpenForRegistration: closedReason === "NONE",
    closedReason,
    wave: {
      id: wave.id,
      nama: wave.nama,
      tahunAjaran: wave.tahunAjaran,
      tanggalMulai: wave.tanggalMulai.toISOString(),
      tanggalSelesai: wave.tanggalSelesai.toISOString(),
      kuota: wave.kuota,
      terisiKuota,
      sisaKuota,
      deskripsi: wave.deskripsi,
    },
  };
}

/**
 * Memproses pendaftaran calon murid baru:
 * 1. Validasi gelombang aktif, jadwal, kuota, dan duplikat NIK.
 * 2. Generate nomor pendaftaran `SPMB-YYYY-XXXX`.
 * 3. Membuat folder di Google Drive & mengunggah seluruh dokumen.
 * 4. Menyimpan Pendaftar + DokumenPendaftar ke PostgreSQL, dengan rollback/cleanup Drive jika gagal.
 */
export async function submitPendaftaran(
  biodata: PendaftaranBiodataInput,
  files: PendaftaranFilesInput
): Promise<PendaftaranReceiptData> {
  const activeWave = await findActiveGelombangForRegistration();
  if (!activeWave) {
    throw new Error(
      "Pendaftaran belum dibuka karena belum ada gelombang pendaftaran yang aktif."
    );
  }

  const now = new Date();
  if (now < activeWave.tanggalMulai) {
    throw new Error(
      `Pendaftaran ${activeWave.nama} belum dibuka. Silakan coba kembali sesuai jadwal.`
    );
  }
  if (now > activeWave.tanggalSelesai) {
    throw new Error(
      `Masa pendaftaran ${activeWave.nama} telah berakhir.`
    );
  }

  const terisiKuota = await countQuotaUsageByGelombangId(activeWave.id);
  if (terisiKuota >= activeWave.kuota) {
    throw new Error(
      `Mohon maaf, kuota ${activeWave.nama} (${activeWave.kuota} murid) sudah penuh.`
    );
  }

  const existingByNik = await findPendaftarByNik(biodata.nik);
  if (existingByNik) {
    throw new Error(
      `NIK ${biodata.nik} sudah terdaftar dengan nomor ${existingByNik.nomorPendaftaran}. Silakan cek status pendaftaran Anda.`
    );
  }

  // Siapkan buffer dokumen sebelum menyentuh Google Drive
  const preparedDocs: PreparedUploadDocument[] = [
    await prepareDocument(
      files.kartuKeluarga,
      "KARTU_KELUARGA",
      "KK",
      "Kartu Keluarga (KK)"
    ),
    await prepareDocument(
      files.aktaKelahiran,
      "AKTA_KELAHIRAN",
      "AKTA",
      "Akta Kelahiran"
    ),
    await prepareDocument(
      files.pasFoto,
      "PAS_FOTO",
      "FOTO",
      "Pas Foto Calon Murid"
    ),
  ];

  if (files.ijazahTkRa) {
    preparedDocs.push(
      await prepareDocument(
        files.ijazahTkRa,
        "IJAZAH_TK_RA",
        "IJAZAH_TK_RA",
        "Ijazah / SKL TK/RA"
      )
    );
  }

  const nomorPendaftaran = await generateUniqueNomorPendaftaran(
    activeWave.tahunAjaran
  );

  // Buat folder di Google Drive: ROOT_FOLDER / {TAHUN_AJARAN} / {NO_PENDAFTARAN}_{NAMA_SISWA}
  const { folderId: driveFolderId, created: folderCreatedNow } =
    await getOrCreateApplicantFolderWithStatus(
      activeWave.tahunAjaran,
      nomorPendaftaran,
      biodata.namaLengkap
    );

  const uploadedFileIds: string[] = [];

  try {
    const dokumenToSave: CreateDokumenDbInput[] = [];

    for (const doc of preparedDocs) {
      const ext = getExtensionFromMime(doc.mimeType);
      const driveFileName = `${doc.filePrefix}_${nomorPendaftaran}.${ext}`;

      const uploaded = await uploadFileToDrive({
        folderId: driveFolderId,
        fileName: driveFileName,
        mimeType: doc.mimeType,
        body: doc.buffer,
      });

      uploadedFileIds.push(uploaded.driveFileId);

      dokumenToSave.push({
        jenis: doc.jenis,
        namaFile: doc.originalName || driveFileName,
        mimeType: doc.mimeType,
        ukuranByte: doc.buffer.byteLength,
        driveFileId: uploaded.driveFileId,
      });
    }

    const created = await createPendaftarWithDokumen(
      {
        nomorPendaftaran,
        gelombangId: activeWave.id,
        namaLengkap: biodata.namaLengkap,
        nik: biodata.nik,
        nisn: biodata.nisn || null,
        noKk: biodata.noKk,
        tempatLahir: biodata.tempatLahir,
        tanggalLahir: new Date(`${biodata.tanggalLahir}T00:00:00.000Z`),
        jenisKelamin: biodata.jenisKelamin,
        asalSekolah: biodata.asalSekolah || null,
        alamat: biodata.alamat,
        namaAyah: biodata.namaAyah,
        pekerjaanAyah: biodata.pekerjaanAyah || null,
        namaIbu: biodata.namaIbu,
        pekerjaanIbu: biodata.pekerjaanIbu || null,
        namaWali: biodata.namaWali || null,
        noHpWa: normalizeWhatsappNumber(biodata.noHpWa),
        emailOrtu: biodata.emailOrtu || null,
        driveFolderId,
      },
      dokumenToSave
    );

    return toReceiptData(created);
  } catch (error: unknown) {
    // Rollback/cleanup: hapus file (dan folder jika baru dibuat oleh request ini)
    const fileCleanup = await Promise.allSettled(
      uploadedFileIds.map((fileId) => deleteFileFromDrive(fileId))
    );
    for (const res of fileCleanup) {
      if (res.status === "rejected") {
        console.error(
          "[submitPendaftaran] Gagal menghapus file Drive saat rollback:",
          res.reason
        );
      }
    }
    if (folderCreatedNow) {
      const folderCleanup = await Promise.allSettled([
        deleteFileFromDrive(driveFolderId),
      ]);
      for (const res of folderCleanup) {
        if (res.status === "rejected") {
          console.error(
            "[submitPendaftaran] Gagal menghapus folder Drive saat rollback:",
            res.reason
          );
        }
      }
    }

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: unknown }).code === "P2002"
    ) {
      throw new Error(
        "NIK atau nomor pendaftaran baru saja digunakan. Silakan kirim ulang formulir."
      );
    }

    throw error;
  }
}

/**
 * Mengecek status pendaftaran secara aman menggunakan Nomor Pendaftaran + NIK/Tanggal Lahir.
 */
export async function cekStatusPendaftaran(
  input: CekStatusInput
): Promise<PendaftaranReceiptData> {
  const isNik = /^\d{16}$/.test(input.verifikasiIdentitas);

  const identity = isNik
    ? { type: "nik" as const, nik: input.verifikasiIdentitas }
    : {
        type: "dob" as const,
        startOfDay: new Date(`${input.verifikasiIdentitas}T00:00:00.000Z`),
        endOfDay: new Date(`${input.verifikasiIdentitas}T23:59:59.999Z`),
      };

  const found = await findPendaftarStatusByNomorAndIdentity(
    input.nomorPendaftaran,
    identity
  );

  if (!found) {
    throw new Error(
      "Data pendaftaran tidak ditemukan. Pastikan Nomor Pendaftaran dan NIK atau Tanggal Lahir sudah sesuai."
    );
  }

  return toReceiptData(found);
}

/**
 * Mengunggah ulang berkas perbaikan oleh wali murid ketika status berstatus `PERLU_PERBAIKAN`,
 * lalu mengembalikan status ke `MENUNGGU_VERIFIKASI`.
 */
export async function resubmitDokumenByWali(
  input: CekStatusInput,
  files: {
    kartuKeluarga?: File | null;
    aktaKelahiran?: File | null;
    pasFoto?: File | null;
    ijazahTkRa?: File | null;
  }
): Promise<PendaftaranReceiptData> {
  const isNik = /^\d{16}$/.test(input.verifikasiIdentitas);
  const identity = isNik
    ? { type: "nik" as const, nik: input.verifikasiIdentitas }
    : {
        type: "dob" as const,
        startOfDay: new Date(`${input.verifikasiIdentitas}T00:00:00.000Z`),
        endOfDay: new Date(`${input.verifikasiIdentitas}T23:59:59.999Z`),
      };

  const target = await findPendaftarForWaliResubmit(
    input.nomorPendaftaran,
    identity
  );
  if (!target) {
    throw new Error(
      "Data pendaftaran tidak ditemukan. Pastikan Nomor Pendaftaran serta NIK atau Tanggal Lahir sesuai."
    );
  }

  if (target.status !== "PERLU_PERBAIKAN") {
    throw new Error(
      "Unggah ulang berkas hanya tersedia apabila status pendaftaran berstatus Perlu Perbaikan."
    );
  }

  const preparedDocs: PreparedUploadDocument[] = [];
  if (files.kartuKeluarga) {
    preparedDocs.push(
      await prepareDocument(
        files.kartuKeluarga,
        "KARTU_KELUARGA",
        "KK",
        "Kartu Keluarga (KK)"
      )
    );
  }
  if (files.aktaKelahiran) {
    preparedDocs.push(
      await prepareDocument(
        files.aktaKelahiran,
        "AKTA_KELAHIRAN",
        "AKTA",
        "Akta Kelahiran"
      )
    );
  }
  if (files.pasFoto) {
    preparedDocs.push(
      await prepareDocument(
        files.pasFoto,
        "PAS_FOTO",
        "FOTO",
        "Pas Foto Calon Murid"
      )
    );
  }
  if (files.ijazahTkRa) {
    preparedDocs.push(
      await prepareDocument(
        files.ijazahTkRa,
        "IJAZAH_TK_RA",
        "IJAZAH_TK_RA",
        "Ijazah / SKL TK/RA"
      )
    );
  }

  if (preparedDocs.length === 0) {
    throw new Error("Unggah minimal 1 berkas perbaikan.");
  }

  let folderId = target.driveFolderId;
  let folderCreatedNow = false;
  if (!folderId || folderId.startsWith("SIMULASI_")) {
    const folderRes = await getOrCreateApplicantFolderWithStatus(
      target.gelombang.tahunAjaran,
      target.nomorPendaftaran,
      target.namaLengkap
    );
    folderId = folderRes.folderId;
    folderCreatedNow = folderRes.created;
  }

  const existingByJenis = new Map(
    target.dokumen.map((item) => [item.jenis, item.driveFileId])
  );
  const newlyUploadedIds: string[] = [];
  const oldFileIdsToDelete: string[] = [];
  const uploadedDocs: CreateDokumenDbInput[] = [];

  try {
    for (const doc of preparedDocs) {
      const ext = getExtensionFromMime(doc.mimeType);
      const driveFileName = `${doc.filePrefix}_${target.nomorPendaftaran}.${ext}`;
      const oldDriveId = existingByJenis.get(doc.jenis);

      const uploaded = await uploadFileToDrive({
        folderId,
        fileName: driveFileName,
        mimeType: doc.mimeType,
        body: doc.buffer,
      });

      newlyUploadedIds.push(uploaded.driveFileId);
      if (
        oldDriveId &&
        !oldDriveId.startsWith("SIMULASI_") &&
        oldDriveId !== uploaded.driveFileId
      ) {
        oldFileIdsToDelete.push(oldDriveId);
      }

      uploadedDocs.push({
        jenis: doc.jenis,
        namaFile: doc.originalName || driveFileName,
        mimeType: doc.mimeType,
        ukuranByte: doc.buffer.byteLength,
        driveFileId: uploaded.driveFileId,
      });
    }

    const updated = await applyWaliResubmitTransaction({
      pendaftarId: target.id,
      driveFolderId: folderId,
      uploadedDocs,
    });

    if (oldFileIdsToDelete.length > 0) {
      await Promise.allSettled(
        oldFileIdsToDelete.map((fileId) => deleteFileFromDrive(fileId))
      );
    }

    return toReceiptData(updated);
  } catch (error: unknown) {
    await Promise.allSettled(
      newlyUploadedIds.map((fileId) => deleteFileFromDrive(fileId))
    );
    if (folderCreatedNow) {
      await Promise.allSettled([deleteFileFromDrive(folderId)]);
    }
    throw error;
  }
}
