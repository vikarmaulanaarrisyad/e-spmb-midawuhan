import type { JenisDokumen, StatusDokumen } from "@/generated/prisma/client";
import { assertValidDocumentSignature } from "@/lib/file-signature";
import {
  ALLOWED_MIME_TYPES,
  deleteFileFromDrive,
  getOrCreateApplicantFolderWithStatus,
  uploadFileToDrive,
  type AllowedMimeType,
} from "@/lib/google-drive";
import { MAX_PENDAFTARAN_FILE_BYTES } from "@/features/pendaftaran/schema";
import {
  countQuotaUsageByGelombangId,
  createAdminPendaftarAuditLog,
  createPendaftarByAdminRecord,
  findGelombangByIdSimple,
  findGelombangForAdminInput,
  findLastNomorPendaftaranByPrefix,
  findPendaftarByNikExcludeId,
  findPendaftarForAdminEdit,
  findPendaftarsEmisForPdf,
  lockGelombangAndCheckQuota,
  runInTransaction,
  updatePendaftarByAdminRecord,
  upsertDokumenPendaftarRecord,
  type AdminWaveOption,
  type PendaftarEmisPersistInput,
  type UpsertDokumenDbInput,
} from "@/features/pendaftar-admin/repository";
import type {
  AdminOptionalFilesInput,
  AdminPendaftarEmisInput,
  PendaftarPdfFormData,
} from "@/features/pendaftar-admin/schema";

export interface ExistingAdminDokumenSummary {
  id: string;
  jenis: JenisDokumen;
  namaFile: string;
  status: StatusDokumen;
  driveFileId: string;
}

export interface AdminPendaftarEditData {
  id: string;
  nomorPendaftaran: string;
  penanggungJawabId: string | null;
  values: AdminPendaftarEmisInput;
  existingDokumen: ExistingAdminDokumenSummary[];
}

export interface AdminPendaftarSavedResult {
  id: string;
  nomorPendaftaran: string;
  namaLengkap: string;
}

interface FileSlotDescriptor {
  field: keyof AdminOptionalFilesInput;
  jenis: JenisDokumen;
  prefix: string;
  label: string;
}

const FILE_SLOTS: readonly FileSlotDescriptor[] = [
  {
    field: "kartuKeluarga",
    jenis: "KARTU_KELUARGA",
    prefix: "KK",
    label: "Kartu Keluarga (KK)",
  },
  {
    field: "aktaKelahiran",
    jenis: "AKTA_KELAHIRAN",
    prefix: "AKTA",
    label: "Akta Kelahiran",
  },
  {
    field: "pasFoto",
    jenis: "PAS_FOTO",
    prefix: "FOTO",
    label: "Pas Foto",
  },
  {
    field: "ijazahTkRa",
    jenis: "IJAZAH_TK_RA",
    prefix: "IJAZAH_TK_RA",
    label: "Ijazah / SKL TK/RA",
  },
  {
    field: "kipPkhKks",
    jenis: "KIP_PKH_KKS",
    prefix: "KIP_PKH_KKS",
    label: "Kartu KIP / PKH / KKS",
  },
] as const;

function nullableStr(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function nullableInt(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isInteger(parsed) ? parsed : null;
}

function nullableDate(value: string): Date | null {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  return new Date(`${trimmed}T00:00:00.000Z`);
}

function formatDateInput(date: Date | null): string {
  if (!date) {
    return "";
  }
  return date.toISOString().slice(0, 10);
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

function mapInputToPersist(
  input: AdminPendaftarEmisInput,
  actorUserId: string,
  options?: {
    penanggungJawabId?: string | null;
    submittedAt?: Date | null;
    verificationOverride?: {
      status: AdminPendaftarEmisInput["status"];
      catatanVerifikasi: string | null;
      verifiedById: string | null;
      verifiedAt: Date | null;
    };
  }
): PendaftarEmisPersistInput {
  const isVerifiedState =
    input.status !== "DRAFT" && input.status !== "MENUNGGU_VERIFIKASI";
  const verificationOverride = options?.verificationOverride;

  return {
    gelombangId: input.gelombangId,
    ...(options?.penanggungJawabId !== undefined
      ? { penanggungJawabId: options.penanggungJawabId }
      : {}),
    ...(options?.submittedAt !== undefined
      ? { submittedAt: options.submittedAt }
      : {}),
    status: verificationOverride ? verificationOverride.status : input.status,
    catatanVerifikasi: verificationOverride
      ? verificationOverride.catatanVerifikasi
      : nullableStr(input.catatanVerifikasi),
    verifiedById: verificationOverride
      ? verificationOverride.verifiedById
      : isVerifiedState
        ? actorUserId
        : null,
    verifiedAt: verificationOverride
      ? verificationOverride.verifiedAt
      : isVerifiedState
        ? new Date()
        : null,
    namaLengkap: input.namaLengkap,
    nik: input.nik,
    nisn: nullableStr(input.nisn),
    noKk: input.noKk,
    noAktaLahir: nullableStr(input.noAktaLahir),
    tempatLahir: input.tempatLahir,
    tanggalLahir: new Date(`${input.tanggalLahir}T00:00:00.000Z`),
    jenisKelamin: input.jenisKelamin,
    agama: input.agama,
    kewarganegaraan: input.kewarganegaraan,
    anakKe: nullableInt(input.anakKe),
    jumlahSaudara: nullableInt(input.jumlahSaudara),
    citaCita: nullableStr(input.citaCita),
    hobi: nullableStr(input.hobi),
    tinggalDengan: nullableStr(input.tinggalDengan),
    jarakKeSekolah: nullableStr(input.jarakKeSekolah),
    transportasi: nullableStr(input.transportasi),
    asalSekolah: nullableStr(input.asalSekolah),
    npsnAsal: nullableStr(input.npsnAsal),
    noKip: nullableStr(input.noKip),
    alamat: input.alamat,
    rt: nullableStr(input.rt),
    rw: nullableStr(input.rw),
    desaKelurahan: nullableStr(input.desaKelurahan),
    kecamatan: nullableStr(input.kecamatan),
    kabupaten: nullableStr(input.kabupaten),
    provinsi: nullableStr(input.provinsi),
    kodePos: nullableStr(input.kodePos),
    namaKepalaKeluarga: nullableStr(input.namaKepalaKeluarga),
    namaAyah: input.namaAyah,
    statusAyah: nullableStr(input.statusAyah),
    nikAyah: nullableStr(input.nikAyah),
    tempatLahirAyah: nullableStr(input.tempatLahirAyah),
    tanggalLahirAyah: nullableDate(input.tanggalLahirAyah),
    pendidikanAyah: nullableStr(input.pendidikanAyah),
    pekerjaanAyah: nullableStr(input.pekerjaanAyah),
    penghasilanAyah: nullableStr(input.penghasilanAyah),
    namaIbu: input.namaIbu,
    statusIbu: nullableStr(input.statusIbu),
    nikIbu: nullableStr(input.nikIbu),
    tempatLahirIbu: nullableStr(input.tempatLahirIbu),
    tanggalLahirIbu: nullableDate(input.tanggalLahirIbu),
    pendidikanIbu: nullableStr(input.pendidikanIbu),
    pekerjaanIbu: nullableStr(input.pekerjaanIbu),
    penghasilanIbu: nullableStr(input.penghasilanIbu),
    namaWali: nullableStr(input.namaWali),
    nikWali: nullableStr(input.nikWali),
    hubunganWali: nullableStr(input.hubunganWali),
    pendidikanWali: nullableStr(input.pendidikanWali),
    pekerjaanWali: nullableStr(input.pekerjaanWali),
    penghasilanWali: nullableStr(input.penghasilanWali),
    noHpWa: normalizeWhatsappNumber(input.noHpWa),
    emailOrtu: nullableStr(input.emailOrtu),
  };
}

async function generateUniqueNomorPendaftaran(
  tahunAjaran: string
): Promise<string> {
  const match = tahunAjaran.match(/^(\d{4})\//);
  const year = match?.[1] ?? String(new Date().getFullYear());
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

interface PreparedOptionalFile {
  jenis: JenisDokumen;
  prefix: string;
  originalName: string;
  mimeType: AllowedMimeType;
  buffer: Buffer;
}

async function prepareOptionalFiles(
  files: AdminOptionalFilesInput
): Promise<PreparedOptionalFile[]> {
  const prepared: PreparedOptionalFile[] = [];

  for (const slot of FILE_SLOTS) {
    const file = files[slot.field];
    if (!file) {
      continue;
    }

    if (!(ALLOWED_MIME_TYPES as readonly string[]).includes(file.type)) {
      throw new Error(
        `${slot.label}: Format file tidak diizinkan. Gunakan JPG, PNG, atau PDF.`
      );
    }

    if (file.size <= 0 || file.size > MAX_PENDAFTARAN_FILE_BYTES) {
      throw new Error(
        `${slot.label}: Ukuran file wajib antara 1 byte hingga 2 MB.`
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (buffer.byteLength > MAX_PENDAFTARAN_FILE_BYTES) {
      throw new Error(`${slot.label}: Ukuran file melebihi batas maksimal 2 MB.`);
    }

    assertValidDocumentSignature(
      buffer,
      file.type as AllowedMimeType,
      slot.label
    );

    prepared.push({
      jenis: slot.jenis,
      prefix: slot.prefix,
      originalName: file.name,
      mimeType: file.type as AllowedMimeType,
      buffer,
    });
  }

  return prepared;
}

/**
 * Mengambil daftar gelombang untuk pilihan form input panitia.
 */
export async function getAdminWaveOptions(): Promise<AdminWaveOption[]> {
  return findGelombangForAdminInput();
}

/**
 * Mengambil data lengkap EMIS 4.0 & KK untuk pencetakan PDF Formulir SPMB terisi otomatis.
 */
export async function getPendaftarsForPdf(
  ids: string[],
  scopeUserId?: string
): Promise<PendaftarPdfFormData[]> {
  const rows = await findPendaftarsEmisForPdf(ids, scopeUserId);

  return rows.map((record) => ({
    id: record.id,
    nomorPendaftaran: record.nomorPendaftaran,
    gelombangNama: record.gelombang.nama,
    tahunAjaran: record.gelombang.tahunAjaran,
    status: record.status,
    penanggungJawabName: record.penanggungJawab
      ? `${record.penanggungJawab.name}${
          record.penanggungJawab.rolePanitia?.nama
            ? ` (${record.penanggungJawab.rolePanitia.nama})`
            : ""
        }`
      : null,
    createdAtIso: record.createdAt.toISOString(),
    namaLengkap: record.namaLengkap,
    nik: record.nik,
    nisn: record.nisn ?? "",
    noKk: record.noKk,
    noAktaLahir: record.noAktaLahir ?? "",
    tempatLahir: record.tempatLahir,
    tanggalLahir: formatDateInput(record.tanggalLahir),
    jenisKelamin: record.jenisKelamin,
    agama: record.agama,
    kewarganegaraan: record.kewarganegaraan,
    anakKe: record.anakKe !== null ? String(record.anakKe) : "",
    jumlahSaudara:
      record.jumlahSaudara !== null ? String(record.jumlahSaudara) : "",
    citaCita: record.citaCita ?? "",
    hobi: record.hobi ?? "",
    tinggalDengan: record.tinggalDengan ?? "",
    jarakKeSekolah: record.jarakKeSekolah ?? "",
    transportasi: record.transportasi ?? "",
    asalSekolah: record.asalSekolah ?? "",
    npsnAsal: record.npsnAsal ?? "",
    noKip: record.noKip ?? "",
    alamat: record.alamat,
    rt: record.rt ?? "",
    rw: record.rw ?? "",
    desaKelurahan: record.desaKelurahan ?? "",
    kecamatan: record.kecamatan ?? "",
    kabupaten: record.kabupaten ?? "",
    provinsi: record.provinsi ?? "",
    kodePos: record.kodePos ?? "",
    namaKepalaKeluarga: record.namaKepalaKeluarga ?? "",
    namaAyah: record.namaAyah,
    statusAyah: record.statusAyah ?? "",
    nikAyah: record.nikAyah ?? "",
    tempatLahirAyah: record.tempatLahirAyah ?? "",
    tanggalLahirAyah: formatDateInput(record.tanggalLahirAyah),
    pendidikanAyah: record.pendidikanAyah ?? "",
    pekerjaanAyah: record.pekerjaanAyah ?? "",
    penghasilanAyah: record.penghasilanAyah ?? "",
    namaIbu: record.namaIbu,
    statusIbu: record.statusIbu ?? "",
    nikIbu: record.nikIbu ?? "",
    tempatLahirIbu: record.tempatLahirIbu ?? "",
    tanggalLahirIbu: formatDateInput(record.tanggalLahirIbu),
    pendidikanIbu: record.pendidikanIbu ?? "",
    pekerjaanIbu: record.pekerjaanIbu ?? "",
    penghasilanIbu: record.penghasilanIbu ?? "",
    namaWali: record.namaWali ?? "",
    nikWali: record.nikWali ?? "",
    hubunganWali: record.hubunganWali ?? "",
    pendidikanWali: record.pendidikanWali ?? "",
    pekerjaanWali: record.pekerjaanWali ?? "",
    penghasilanWali: record.penghasilanWali ?? "",
    noHpWa: record.noHpWa,
    emailOrtu: record.emailOrtu ?? "",
    dokumenJenisList: record.dokumen.map((d) => d.jenis),
  }));
}

/**
 * Mengambil data lengkap pendaftar untuk form edit/lengkapi EMIS 4.0 oleh panitia.
 */
export async function getAdminPendaftarEditData(
  pendaftarId: string
): Promise<AdminPendaftarEditData | null> {
  const record = await findPendaftarForAdminEdit(pendaftarId);
  if (!record) {
    return null;
  }

  return {
    id: record.id,
    nomorPendaftaran: record.nomorPendaftaran,
    penanggungJawabId: record.penanggungJawabId,
    values: {
      gelombangId: record.gelombangId,
      status: record.status,
      catatanVerifikasi: record.catatanVerifikasi ?? "",
      namaLengkap: record.namaLengkap,
      nik: record.nik,
      nisn: record.nisn ?? "",
      noKk: record.noKk,
      noAktaLahir: record.noAktaLahir ?? "",
      tempatLahir: record.tempatLahir,
      tanggalLahir: formatDateInput(record.tanggalLahir),
      jenisKelamin: record.jenisKelamin,
      agama: record.agama,
      kewarganegaraan: record.kewarganegaraan,
      anakKe: record.anakKe !== null ? String(record.anakKe) : "",
      jumlahSaudara:
        record.jumlahSaudara !== null ? String(record.jumlahSaudara) : "",
      citaCita: record.citaCita ?? "",
      hobi: record.hobi ?? "",
      tinggalDengan: record.tinggalDengan ?? "",
      jarakKeSekolah: record.jarakKeSekolah ?? "",
      transportasi: record.transportasi ?? "",
      asalSekolah: record.asalSekolah ?? "",
      npsnAsal: record.npsnAsal ?? "",
      noKip: record.noKip ?? "",
      alamat: record.alamat,
      rt: record.rt ?? "",
      rw: record.rw ?? "",
      desaKelurahan: record.desaKelurahan ?? "",
      kecamatan: record.kecamatan ?? "",
      kabupaten: record.kabupaten ?? "",
      provinsi: record.provinsi ?? "",
      kodePos: record.kodePos ?? "",
      namaKepalaKeluarga: record.namaKepalaKeluarga ?? "",
      namaAyah: record.namaAyah,
      statusAyah: record.statusAyah ?? "",
      nikAyah: record.nikAyah ?? "",
      tempatLahirAyah: record.tempatLahirAyah ?? "",
      tanggalLahirAyah: formatDateInput(record.tanggalLahirAyah),
      pendidikanAyah: record.pendidikanAyah ?? "",
      pekerjaanAyah: record.pekerjaanAyah ?? "",
      penghasilanAyah: record.penghasilanAyah ?? "",
      namaIbu: record.namaIbu,
      statusIbu: record.statusIbu ?? "",
      nikIbu: record.nikIbu ?? "",
      tempatLahirIbu: record.tempatLahirIbu ?? "",
      tanggalLahirIbu: formatDateInput(record.tanggalLahirIbu),
      pendidikanIbu: record.pendidikanIbu ?? "",
      pekerjaanIbu: record.pekerjaanIbu ?? "",
      penghasilanIbu: record.penghasilanIbu ?? "",
      namaWali: record.namaWali ?? "",
      nikWali: record.nikWali ?? "",
      hubunganWali: record.hubunganWali ?? "",
      pendidikanWali: record.pendidikanWali ?? "",
      pekerjaanWali: record.pekerjaanWali ?? "",
      penghasilanWali: record.penghasilanWali ?? "",
      noHpWa: record.noHpWa,
      emailOrtu: record.emailOrtu ?? "",
    },
    existingDokumen: record.dokumen.map((doc) => ({
      id: doc.id,
      jenis: doc.jenis,
      namaFile: doc.namaFile,
      status: doc.status,
      driveFileId: doc.driveFileId,
    })),
  };
}

/**
 * Input murid baru lengkap (EMIS 4.0 & KK) oleh Panitia/Superadmin.
 * Dokumen bersifat opsional; jika diunggah akan disimpan ke Google Drive dengan rollback otomatis bila gagal.
 */
export async function createPendaftarByAdmin(
  input: AdminPendaftarEmisInput,
  files: AdminOptionalFilesInput,
  actorUserId: string,
  canVerify = true
): Promise<AdminPendaftarSavedResult> {
  const effectiveInput: AdminPendaftarEmisInput = canVerify
    ? input
    : {
        ...input,
        status:
          input.status === "DRAFT" || input.status === "MENUNGGU_VERIFIKASI"
            ? input.status
            : "DRAFT",
        catatanVerifikasi: "",
      };

  const wave = await findGelombangByIdSimple(effectiveInput.gelombangId);
  if (!wave) {
    throw new Error("Gelombang pendaftaran yang dipilih tidak ditemukan.");
  }

  if (effectiveInput.status !== "DITOLAK") {
    const terisi = await countQuotaUsageByGelombangId(wave.id);
    if (terisi >= wave.kuota) {
      throw new Error(
        `Kuota ${wave.nama} (${wave.kuota} murid) sudah penuh. Pilih gelombang lain atau tingkatkan kuota terlebih dahulu.`
      );
    }
  }

  const duplicateNik = await findPendaftarByNikExcludeId(effectiveInput.nik);
  if (duplicateNik) {
    throw new Error(
      `NIK ${effectiveInput.nik} sudah terdaftar dengan nomor ${duplicateNik.nomorPendaftaran}.`
    );
  }

  const preparedFiles = await prepareOptionalFiles(files);
  const nomorPendaftaran = await generateUniqueNomorPendaftaran(
    wave.tahunAjaran
  );

  let driveFolderId: string | null = null;
  let folderCreatedNow = false;
  const uploadedFileIds: string[] = [];
  const dokumenToSave: UpsertDokumenDbInput[] = [];

  try {
    if (preparedFiles.length > 0) {
      const folderResult = await getOrCreateApplicantFolderWithStatus(
        wave.tahunAjaran,
        nomorPendaftaran,
        effectiveInput.namaLengkap
      );
      driveFolderId = folderResult.folderId;
      folderCreatedNow = folderResult.created;

      for (const file of preparedFiles) {
        const ext = getExtensionFromMime(file.mimeType);
        const driveFileName = `${file.prefix}_${nomorPendaftaran}.${ext}`;

        const uploaded = await uploadFileToDrive({
          folderId: driveFolderId,
          fileName: driveFileName,
          mimeType: file.mimeType,
          body: file.buffer,
        });

        uploadedFileIds.push(uploaded.driveFileId);
        dokumenToSave.push({
          jenis: file.jenis,
          namaFile: file.originalName || driveFileName,
          mimeType: file.mimeType,
          ukuranByte: file.buffer.byteLength,
          driveFileId: uploaded.driveFileId,
        });
      }
    }

    const persistData = mapInputToPersist(effectiveInput, actorUserId, {
      penanggungJawabId: actorUserId,
      submittedAt:
        effectiveInput.status === "MENUNGGU_VERIFIKASI" ? new Date() : null,
    });

    const created = await runInTransaction(async (tx) => {
      if (effectiveInput.status !== "DITOLAK") {
        const { kuota, terisi } = await lockGelombangAndCheckQuota(tx, wave.id);
        if (terisi >= kuota) {
          throw new Error(
            `Kuota ${wave.nama} (${kuota} murid) sudah penuh. Pilih gelombang lain atau tingkatkan kuota terlebih dahulu.`
          );
        }
      }

      const record = await createPendaftarByAdminRecord(
        tx,
        {
          ...persistData,
          nomorPendaftaran,
          driveFolderId,
        },
        dokumenToSave
      );

      await createAdminPendaftarAuditLog(tx, {
        userId: actorUserId,
        action: "ADMIN_CREATE_PENDAFTAR",
        targetId: record.id,
        pendaftarId: record.id,
        details: {
          nomorPendaftaran: record.nomorPendaftaran,
          namaLengkap: record.namaLengkap,
          gelombang: `${wave.nama} (${wave.tahunAjaran})`,
          status: effectiveInput.status,
          uploadedDocumentsCount: dokumenToSave.length,
        },
      });

      return record;
    });

    return created;
  } catch (error: unknown) {
    if (uploadedFileIds.length > 0) {
      await Promise.allSettled(
        uploadedFileIds.map((fileId) => deleteFileFromDrive(fileId))
      );
    }
    if (driveFolderId && folderCreatedNow) {
      await Promise.allSettled([deleteFileFromDrive(driveFolderId)]);
    }
    throw error;
  }
}

/**
 * Memperbarui/melengkapi data EMIS 4.0 & KK pendaftar yang sudah ada oleh Panitia/Superadmin.
 */
export async function updatePendaftarEmisByAdmin(
  pendaftarId: string,
  input: AdminPendaftarEmisInput,
  files: AdminOptionalFilesInput,
  actorUserId: string,
  canVerify = true,
  canViewAll = true
): Promise<AdminPendaftarSavedResult> {
  const existing = await findPendaftarForAdminEdit(pendaftarId);
  if (!existing) {
    throw new Error("Data pendaftar tidak ditemukan.");
  }

  if (!canViewAll && existing.penanggungJawabId !== actorUserId) {
    throw new Error(
      "Akses ditolak. Anda hanya berhak mengedit calon murid tanggung jawab Anda sendiri."
    );
  }

  if (
    !canVerify &&
    (existing.status === "TERVERIFIKASI" ||
      existing.status === "DITERIMA" ||
      existing.status === "DITOLAK")
  ) {
    throw new Error(
      "Data murid ini sudah diproses final oleh Tim Verifikator dan tidak dapat diubah lagi oleh penginput."
    );
  }

  const wave = await findGelombangByIdSimple(input.gelombangId);
  if (!wave) {
    throw new Error("Gelombang pendaftaran yang dipilih tidak ditemukan.");
  }

  let nextStatus = existing.status;
  let nextCatatan = existing.catatanVerifikasi;
  let nextVerifiedById = existing.verifiedById;
  let nextVerifiedAt = existing.verifiedAt;
  if (canVerify) {
    nextStatus = input.status;
    nextCatatan = nullableStr(input.catatanVerifikasi);
  } else if (
    input.status === "DRAFT" ||
    input.status === "MENUNGGU_VERIFIKASI"
  ) {
    nextStatus = input.status;
    if (
      existing.status === "PERLU_PERBAIKAN" &&
      nextStatus === "MENUNGGU_VERIFIKASI"
    ) {
      nextCatatan = null;
      nextVerifiedById = null;
      nextVerifiedAt = null;
    }
  }

  const isStatusOrNoteChanged =
    canVerify &&
    (nextStatus !== existing.status ||
      nextCatatan !== existing.catatanVerifikasi);

  const verificationOverride = isStatusOrNoteChanged
    ? undefined
    : {
        status: nextStatus,
        catatanVerifikasi: nextCatatan,
        verifiedById: nextVerifiedById,
        verifiedAt: nextVerifiedAt,
      };

  const nextSubmittedAt =
    nextStatus === "MENUNGGU_VERIFIKASI" &&
    existing.status !== "MENUNGGU_VERIFIKASI"
      ? new Date()
      : existing.submittedAt;

  const consumesQuotaAfter = nextStatus !== "DITOLAK";
  const consumesQuotaBefore = existing.status !== "DITOLAK";
  const needsQuotaCheck =
    consumesQuotaAfter &&
    (input.gelombangId !== existing.gelombangId || !consumesQuotaBefore);

  if (needsQuotaCheck) {
    const terisi = await countQuotaUsageByGelombangId(wave.id);
    if (terisi >= wave.kuota) {
      throw new Error(
        `Kuota ${wave.nama} (${wave.kuota} murid) sudah penuh.`
      );
    }
  }

  const duplicateNik = await findPendaftarByNikExcludeId(input.nik, existing.id);
  if (duplicateNik) {
    throw new Error(
      `NIK ${input.nik} sudah digunakan oleh pendaftar ${duplicateNik.nomorPendaftaran}.`
    );
  }

  const preparedFiles = await prepareOptionalFiles(files);
  const existingDocByJenis = new Map(
    existing.dokumen.map((doc) => [doc.jenis, doc])
  );

  let nextDriveFolderId = existing.driveFolderId;
  let folderCreatedNow = false;
  const newlyUploadedFileIds: string[] = [];
  const oldDriveFileIdsToDelete: string[] = [];
  const uploadedDokumen: UpsertDokumenDbInput[] = [];

  try {
    if (preparedFiles.length > 0) {
      const needsNewFolder =
        !nextDriveFolderId || nextDriveFolderId.startsWith("SIMULASI_");

      if (needsNewFolder) {
        const folderResult = await getOrCreateApplicantFolderWithStatus(
          wave.tahunAjaran,
          existing.nomorPendaftaran,
          input.namaLengkap
        );
        nextDriveFolderId = folderResult.folderId;
        folderCreatedNow = folderResult.created;
      }

      if (!nextDriveFolderId) {
        throw new Error("Gagal menentukan folder Google Drive pendaftar.");
      }

      for (const file of preparedFiles) {
        const ext = getExtensionFromMime(file.mimeType);
        const driveFileName = `${file.prefix}_${existing.nomorPendaftaran}.${ext}`;
        const previousDoc = existingDocByJenis.get(file.jenis);
        const oldDriveFileId =
          previousDoc && !previousDoc.driveFileId.startsWith("SIMULASI_")
            ? previousDoc.driveFileId
            : null;

        const uploaded = await uploadFileToDrive({
          folderId: nextDriveFolderId,
          fileName: driveFileName,
          mimeType: file.mimeType,
          body: file.buffer,
        });

        newlyUploadedFileIds.push(uploaded.driveFileId);
        if (oldDriveFileId && oldDriveFileId !== uploaded.driveFileId) {
          oldDriveFileIdsToDelete.push(oldDriveFileId);
        }

        uploadedDokumen.push({
          jenis: file.jenis,
          namaFile: file.originalName || driveFileName,
          mimeType: file.mimeType,
          ukuranByte: file.buffer.byteLength,
          driveFileId: uploaded.driveFileId,
        });
      }
    }

    const persistData = mapInputToPersist(input, actorUserId, {
      penanggungJawabId: canVerify
        ? existing.penanggungJawabId
        : existing.penanggungJawabId ?? actorUserId,
      submittedAt: nextSubmittedAt,
      verificationOverride,
    });

    const updated = await runInTransaction(async (tx) => {
      if (needsQuotaCheck) {
        const { kuota, terisi } = await lockGelombangAndCheckQuota(tx, wave.id);
        if (terisi >= kuota) {
          throw new Error(
            `Kuota ${wave.nama} (${kuota} murid) sudah penuh.`
          );
        }
      }

      const record = await updatePendaftarByAdminRecord(tx, existing.id, {
        ...persistData,
        ...(nextDriveFolderId !== existing.driveFolderId
          ? { driveFolderId: nextDriveFolderId }
          : {}),
      });

      for (const doc of uploadedDokumen) {
        await upsertDokumenPendaftarRecord(tx, existing.id, doc);
      }

      await createAdminPendaftarAuditLog(tx, {
        userId: actorUserId,
        action: "ADMIN_UPDATE_EMIS_PENDAFTAR",
        targetId: record.id,
        pendaftarId: record.id,
        details: {
          nomorPendaftaran: record.nomorPendaftaran,
          namaLengkap: record.namaLengkap,
          previousStatus: existing.status,
          newStatus: nextStatus,
          updatedDocumentsCount: uploadedDokumen.length,
        },
      });

      return record;
    });

    // Hapus file Drive lama HANYA setelah transaksi DB sukses (agar aman dari rollback)
    if (oldDriveFileIdsToDelete.length > 0) {
      await Promise.allSettled(
        oldDriveFileIdsToDelete.map((fileId) => deleteFileFromDrive(fileId))
      );
    }

    return updated;
  } catch (error: unknown) {
    if (newlyUploadedFileIds.length > 0) {
      await Promise.allSettled(
        newlyUploadedFileIds.map((fileId) => deleteFileFromDrive(fileId))
      );
    }
    if (nextDriveFolderId && folderCreatedNow) {
      await Promise.allSettled([deleteFileFromDrive(nextDriveFolderId)]);
    }
    throw error;
  }
}
