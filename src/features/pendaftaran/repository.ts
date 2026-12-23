import type {
  JenisDokumen,
  JenisKelamin,
  LembagaTujuan,
  Prisma,
  StatusDokumen,
  StatusPendaftaran,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export interface ActiveWaveRecord {
  id: string;
  nama: string;
  tahunAjaran: string;
  tanggalMulai: Date;
  tanggalSelesai: Date;
  kuota: number;
  isActive: boolean;
  deskripsi: string | null;
}

export interface CreatePendaftarDbInput {
  nomorPendaftaran: string;
  gelombangId: string;
  namaLengkap: string;
  nik: string;
  nisn: string | null;
  noKk: string;
  tempatLahir: string;
  tanggalLahir: Date;
  jenisKelamin: JenisKelamin;
  asalSekolah: string | null;
  alamat: string;
  namaAyah: string;
  pekerjaanAyah: string | null;
  namaIbu: string;
  pekerjaanIbu: string | null;
  namaWali: string | null;
  noHpWa: string;
  emailOrtu: string | null;
  driveFolderId: string;
}

export interface CreateDokumenDbInput {
  jenis: JenisDokumen;
  namaFile: string;
  mimeType: string;
  ukuranByte: number;
  driveFileId: string;
}

export interface PendaftarPublicRecord {
  id: string;
  nomorPendaftaran: string;
  namaLengkap: string;
  nik: string;
  nisn: string | null;
  tempatLahir: string;
  tanggalLahir: Date;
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
  tanggalDaftarUlang: Date | null;
  lembagaTujuan: LembagaTujuan | null;
  kelasPenempatan: string | null;
  nisMadrasah: string | null;
  catatanDaftarUlang: string | null;
  ruangTesAkademik: string | null;
  noPesertaTes: string | null;
  jadwalTesAkademik: string | null;
  verifiedAt: Date | null;
  createdAt: Date;
  gelombang: {
    id: string;
    nama: string;
    tahunAjaran: string;
  };
  dokumen: Array<{
    id: string;
    jenis: JenisDokumen;
    namaFile: string;
    mimeType: string;
    ukuranByte: number;
    status: StatusDokumen;
    catatan: string | null;
  }>;
}

const PUBLIC_PENDAFTAR_SELECT = {
  id: true,
  nomorPendaftaran: true,
  namaLengkap: true,
  nik: true,
  nisn: true,
  tempatLahir: true,
  tanggalLahir: true,
  jenisKelamin: true,
  asalSekolah: true,
  alamat: true,
  namaAyah: true,
  namaIbu: true,
  namaWali: true,
  noHpWa: true,
  status: true,
  catatanVerifikasi: true,
  isDaftarUlang: true,
  tanggalDaftarUlang: true,
  lembagaTujuan: true,
  kelasPenempatan: true,
  nisMadrasah: true,
  catatanDaftarUlang: true,
  ruangTesAkademik: true,
  noPesertaTes: true,
  jadwalTesAkademik: true,
  verifiedAt: true,
  createdAt: true,
  gelombang: {
    select: {
      id: true,
      nama: true,
      tahunAjaran: true,
    },
  },
  dokumen: {
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      jenis: true,
      namaFile: true,
      mimeType: true,
      ukuranByte: true,
      status: true,
      catatan: true,
    },
  },
} satisfies Prisma.PendaftarSelect;

/**
 * Mengambil gelombang pendaftaran yang sedang berstatus aktif.
 */
export async function findActiveGelombangForRegistration(): Promise<ActiveWaveRecord | null> {
  return prisma.gelombangPendaftaran.findFirst({
    where: { isActive: true },
    orderBy: { tanggalMulai: "asc" },
    select: {
      id: true,
      nama: true,
      tahunAjaran: true,
      tanggalMulai: true,
      tanggalSelesai: true,
      kuota: true,
      isActive: true,
      deskripsi: true,
    },
  });
}

/**
 * Menghitung jumlah pendaftar yang terhitung mengisi kuota pada suatu gelombang.
 */
export async function countQuotaUsageByGelombangId(
  gelombangId: string
): Promise<number> {
  return prisma.pendaftar.count({
    where: {
      gelombangId,
      status: { not: "DITOLAK" },
    },
  });
}

/**
 * Mencari pendaftar berdasarkan NIK untuk mencegah pendaftaran ganda.
 */
export async function findPendaftarByNik(
  nik: string
): Promise<{ id: string; nomorPendaftaran: string } | null> {
  return prisma.pendaftar.findUnique({
    where: { nik },
    select: {
      id: true,
      nomorPendaftaran: true,
    },
  });
}

/**
 * Mengambil nomor pendaftaran terakhir berdasarkan prefix tahun (mis. `SPMB-2026-`).
 */
export async function findLastNomorPendaftaranByPrefix(
  prefix: string
): Promise<string | null> {
  const rows = await prisma.pendaftar.findMany({
    where: {
      nomorPendaftaran: { startsWith: prefix },
    },
    select: { nomorPendaftaran: true },
  });

  if (rows.length === 0) {
    return null;
  }

  let maxNum = 0;
  let maxNomor: string | null = null;
  for (const row of rows) {
    const seq = Number(row.nomorPendaftaran.split("-")[2]);
    if (Number.isFinite(seq) && seq >= maxNum) {
      maxNum = seq;
      maxNomor = row.nomorPendaftaran;
    }
  }
  return maxNomor;
}

/**
 * Menyimpan data Pendaftar beserta DokumenPendaftar dalam satu transaksi atomik
 * sambil mengunci baris GelombangPendaftaran dan memastikan kuota belum terlampaui.
 */
export async function createPendaftarWithDokumen(
  pendaftarData: CreatePendaftarDbInput,
  dokumenList: CreateDokumenDbInput[]
): Promise<PendaftarPublicRecord> {
  return prisma.$transaction(async (tx) => {
    const lockedWaves = await tx.$queryRaw<
      Array<{ id: string; nama: string; kuota: number; isActive: boolean }>
    >`
      SELECT "id", "nama", "kuota", "isActive"
      FROM "GelombangPendaftaran"
      WHERE "id" = ${pendaftarData.gelombangId}
      FOR UPDATE
    `;

    const wave = lockedWaves[0];
    if (!wave || !wave.isActive) {
      throw new Error("Gelombang pendaftaran sudah tidak aktif.");
    }

    const terisi = await tx.pendaftar.count({
      where: {
        gelombangId: wave.id,
        status: { not: "DITOLAK" },
      },
    });

    if (terisi >= wave.kuota) {
      throw new Error(
        `Mohon maaf, kuota ${wave.nama} (${wave.kuota} murid) sudah penuh.`
      );
    }

    return tx.pendaftar.create({
      data: {
        ...pendaftarData,
        dokumen: {
          create: dokumenList,
        },
      },
      select: PUBLIC_PENDAFTAR_SELECT,
    });
  });
}

/**
 * Mencari status pendaftaran publik berdasarkan Nomor Pendaftaran + verifikasi NIK atau Tanggal Lahir.
 */
export async function findPendaftarStatusByNomorAndIdentity(
  nomorPendaftaran: string,
  identity:
    | { type: "nik"; nik: string }
    | { type: "dob"; startOfDay: Date; endOfDay: Date }
): Promise<PendaftarPublicRecord | null> {
  const where: Prisma.PendaftarWhereInput =
    identity.type === "nik"
      ? {
          nomorPendaftaran,
          nik: identity.nik,
        }
      : {
          nomorPendaftaran,
          tanggalLahir: {
            gte: identity.startOfDay,
            lte: identity.endOfDay,
          },
        };

  return prisma.pendaftar.findFirst({
    where,
    select: PUBLIC_PENDAFTAR_SELECT,
  });
}

export interface WaliResubmitTargetRecord {
  id: string;
  nomorPendaftaran: string;
  namaLengkap: string;
  status: StatusPendaftaran;
  driveFolderId: string | null;
  gelombang: {
    tahunAjaran: string;
  };
  dokumen: Array<{
    id: string;
    jenis: JenisDokumen;
    driveFileId: string;
  }>;
}

export async function findPendaftarForWaliResubmit(
  nomorPendaftaran: string,
  identity:
    | { type: "nik"; nik: string }
    | { type: "dob"; startOfDay: Date; endOfDay: Date }
): Promise<WaliResubmitTargetRecord | null> {
  const where: Prisma.PendaftarWhereInput =
    identity.type === "nik"
      ? { nomorPendaftaran, nik: identity.nik }
      : {
          nomorPendaftaran,
          tanggalLahir: {
            gte: identity.startOfDay,
            lte: identity.endOfDay,
          },
        };

  return prisma.pendaftar.findFirst({
    where,
    select: {
      id: true,
      nomorPendaftaran: true,
      namaLengkap: true,
      status: true,
      driveFolderId: true,
      gelombang: {
        select: { tahunAjaran: true },
      },
      dokumen: {
        select: {
          id: true,
          jenis: true,
          driveFileId: true,
        },
      },
    },
  });
}

export async function applyWaliResubmitTransaction(params: {
  pendaftarId: string;
  driveFolderId: string;
  uploadedDocs: CreateDokumenDbInput[];
}): Promise<PendaftarPublicRecord> {
  return prisma.$transaction(async (tx) => {
    for (const doc of params.uploadedDocs) {
      await tx.dokumenPendaftar.upsert({
        where: {
          pendaftarId_jenis: {
            pendaftarId: params.pendaftarId,
            jenis: doc.jenis,
          },
        },
        update: {
          namaFile: doc.namaFile,
          mimeType: doc.mimeType,
          ukuranByte: doc.ukuranByte,
          driveFileId: doc.driveFileId,
          status: "BELUM_DIVERIFIKASI",
          catatan: null,
        },
        create: {
          pendaftarId: params.pendaftarId,
          jenis: doc.jenis,
          namaFile: doc.namaFile,
          mimeType: doc.mimeType,
          ukuranByte: doc.ukuranByte,
          driveFileId: doc.driveFileId,
          status: "BELUM_DIVERIFIKASI",
        },
      });
    }

    return tx.pendaftar.update({
      where: { id: params.pendaftarId },
      data: {
        driveFolderId: params.driveFolderId,
        status: "MENUNGGU_VERIFIKASI",
        submittedAt: new Date(),
        verifiedById: null,
        verifiedAt: null,
        catatanVerifikasi:
          "Berkas perbaikan telah diunggah oleh wali murid melalui portal Cek Status.",
      },
      select: PUBLIC_PENDAFTAR_SELECT,
    });
  });
}
