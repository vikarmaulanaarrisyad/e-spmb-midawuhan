import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  JenisDokumen,
  JenisKelamin,
  PrismaClient,
  Role,
  StatusDokumen,
  StatusPendaftaran,
} from "../src/generated/prisma/client";

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error(
      "DATABASE_URL belum diatur. Pastikan file .env sudah berisi koneksi PostgreSQL."
    );
  }

  const adapter = new PrismaPg({ connectionString: databaseUrl });
  const prisma = new PrismaClient({ adapter });

  const adminEmail = (
    process.env.SEED_ADMIN_EMAIL ?? "admin@mibustanulhuda.sch.id"
  )
    .toLowerCase()
    .trim();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "AdminSPMB2026!";
  const adminName = process.env.SEED_ADMIN_NAME ?? "Superadmin SPMB";

  try {
    // 1. Akun SUPERADMIN & PANITIA
    const [superadminHash, panitiaHash] = await Promise.all([
      bcrypt.hash(adminPassword, 12),
      bcrypt.hash("PanitiaSPMB2026!", 12),
    ]);

    const superadmin = await prisma.user.upsert({
      where: { email: adminEmail },
      update: {
        name: adminName,
        role: Role.SUPERADMIN,
        isActive: true,
      },
      create: {
        name: adminName,
        email: adminEmail,
        passwordHash: superadminHash,
        role: Role.SUPERADMIN,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });

    const panitia = await prisma.user.upsert({
      where: { email: "panitia@mibustanulhuda.sch.id" },
      update: {
        name: "Panitia Verifikator",
        role: Role.PANITIA,
        isActive: true,
      },
      create: {
        name: "Panitia Verifikator",
        email: "panitia@mibustanulhuda.sch.id",
        passwordHash: panitiaHash,
        role: Role.PANITIA,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });

    // 2. Gelombang Pendaftaran Aktif untuk Simulasi
    const now = new Date();
    const startDate = new Date(now);
    startDate.setUTCDate(startDate.getUTCDate() - 7);
    startDate.setUTCHours(0, 0, 0, 0);

    const endDate = new Date(now);
    endDate.setUTCDate(endDate.getUTCDate() + 60);
    endDate.setUTCHours(23, 59, 59, 999);

    const existingWave = await prisma.gelombangPendaftaran.findFirst({
      where: {
        nama: "Gelombang 1",
        tahunAjaran: "2026/2027",
      },
    });

    const gelombang = existingWave
      ? await prisma.gelombangPendaftaran.update({
          where: { id: existingWave.id },
          data: {
            isActive: true,
            tanggalMulai: startDate,
            tanggalSelesai: endDate,
            kuota: 40,
          },
        })
      : await prisma.gelombangPendaftaran.create({
          data: {
            nama: "Gelombang 1",
            tahunAjaran: "2026/2027",
            tanggalMulai: startDate,
            tanggalSelesai: endDate,
            kuota: 40,
            isActive: true,
            deskripsi:
              "Pendaftaran murid baru jalur reguler Tahun Ajaran 2026/2027.",
          },
        });

    // 3. Contoh Pendaftar Simulasi untuk uji /cek-status dan /admin/gelombang
    await prisma.pendaftar.upsert({
      where: { nomorPendaftaran: "SPMB-2026-0001" },
      update: {},
      create: {
        nomorPendaftaran: "SPMB-2026-0001",
        gelombangId: gelombang.id,
        namaLengkap: "Ahmad Fauzan Pratama",
        nik: "3304011205190001",
        nisn: "0198765432",
        noKk: "3304010101150001",
        tempatLahir: "Banjarnegara",
        tanggalLahir: new Date("2019-05-12T00:00:00.000Z"),
        jenisKelamin: JenisKelamin.LAKI_LAKI,
        asalSekolah: "RA Bustanul Huda Dawuhan",
        alamat: "Dusun Dawuhan RT 02 RW 01, Kec. Wanayasa, Kab. Banjarnegara",
        namaAyah: "Budi Santoso",
        pekerjaanAyah: "Wiraswasta",
        namaIbu: "Siti Aminah",
        pekerjaanIbu: "Ibu Rumah Tangga",
        noHpWa: "081234567891",
        driveFolderId: "SIMULASI_FOLDER_0001",
        status: StatusPendaftaran.TERVERIFIKASI,
        catatanVerifikasi: "Berkas lengkap dan sesuai aslinya.",
        verifiedById: superadmin.id,
        verifiedAt: new Date(),
        dokumen: {
          create: [
            {
              jenis: JenisDokumen.KARTU_KELUARGA,
              namaFile: "KK_SPMB-2026-0001.jpg",
              mimeType: "image/jpeg",
              ukuranByte: 420120,
              driveFileId: "SIMULASI_FILE_KK_0001",
              status: StatusDokumen.VALID,
            },
            {
              jenis: JenisDokumen.AKTA_KELAHIRAN,
              namaFile: "AKTA_SPMB-2026-0001.jpg",
              mimeType: "image/jpeg",
              ukuranByte: 385000,
              driveFileId: "SIMULASI_FILE_AKTA_0001",
              status: StatusDokumen.VALID,
            },
            {
              jenis: JenisDokumen.PAS_FOTO,
              namaFile: "FOTO_SPMB-2026-0001.png",
              mimeType: "image/png",
              ukuranByte: 210450,
              driveFileId: "SIMULASI_FILE_FOTO_0001",
              status: StatusDokumen.VALID,
            },
          ],
        },
      },
    });

    await prisma.pendaftar.upsert({
      where: { nomorPendaftaran: "SPMB-2026-0002" },
      update: {},
      create: {
        nomorPendaftaran: "SPMB-2026-0002",
        gelombangId: gelombang.id,
        namaLengkap: "Aisyah Nur Hidayah",
        nik: "3304015408190002",
        noKk: "3304010203160002",
        tempatLahir: "Banjarnegara",
        tanggalLahir: new Date("2019-08-14T00:00:00.000Z"),
        jenisKelamin: JenisKelamin.PEREMPUAN,
        asalSekolah: "TK Pertiwi Dawuhan",
        alamat: "Dusun Krajan RT 04 RW 02, Desa Dawuhan, Banjarnegara",
        namaAyah: "Hendra Wijaya",
        pekerjaanAyah: "Petani",
        namaIbu: "Rahmawati",
        pekerjaanIbu: "Pedagang",
        noHpWa: "085712345678",
        driveFolderId: "SIMULASI_FOLDER_0002",
        status: StatusPendaftaran.MENUNGGU_VERIFIKASI,
        dokumen: {
          create: [
            {
              jenis: JenisDokumen.KARTU_KELUARGA,
              namaFile: "KK_SPMB-2026-0002.pdf",
              mimeType: "application/pdf",
              ukuranByte: 615000,
              driveFileId: "SIMULASI_FILE_KK_0002",
              status: StatusDokumen.BELUM_DIVERIFIKASI,
            },
            {
              jenis: JenisDokumen.AKTA_KELAHIRAN,
              namaFile: "AKTA_SPMB-2026-0002.jpg",
              mimeType: "image/jpeg",
              ukuranByte: 340000,
              driveFileId: "SIMULASI_FILE_AKTA_0002",
              status: StatusDokumen.BELUM_DIVERIFIKASI,
            },
            {
              jenis: JenisDokumen.PAS_FOTO,
              namaFile: "FOTO_SPMB-2026-0002.jpg",
              mimeType: "image/jpeg",
              ukuranByte: 195000,
              driveFileId: "SIMULASI_FILE_FOTO_0002",
              status: StatusDokumen.BELUM_DIVERIFIKASI,
            },
          ],
        },
      },
    });

    console.info("Seed simulasi berhasil:", {
      superadmin: superadmin.email,
      panitia: panitia.email,
      gelombang: `${gelombang.nama} (${gelombang.tahunAjaran})`,
      contohPendaftar: ["SPMB-2026-0001", "SPMB-2026-0002"],
    });
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Gagal menjalankan seed database:", error);
  process.exit(1);
});
