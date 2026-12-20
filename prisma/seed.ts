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
import type { PermissionKey } from "../src/lib/permissions";

interface RolePresetSeed {
  kode: string;
  nama: string;
  deskripsi: string;
  permissions: PermissionKey[];
}

const DEFAULT_ROLE_PRESETS: readonly RolePresetSeed[] = [
  {
    kode: "TIM_INPUT",
    nama: "Tim Input Guru",
    deskripsi:
      "Tim guru penginput data murid baru (manual/Excel), bertanggung jawab mengajukan ke Verifikator dan memperbaiki data yang dikembalikan.",
    permissions: ["DASHBOARD_VIEW", "PENDAFTAR_READ", "PENDAFTAR_WRITE"],
  },
  {
    kode: "VERIFIKATOR",
    nama: "Tim Verifikator",
    deskripsi:
      "Tim verifikator madrasah yang memeriksa pengajuan data & berkas dari guru, mengembalikan jika tidak valid, atau meneruskan ke tahap berikutnya.",
    permissions: [
      "DASHBOARD_VIEW",
      "PENDAFTAR_READ",
      "PENDAFTAR_READ_ALL",
      "VERIFIKASI_MANAGE",
      "EXPORT_EXCEL",
    ],
  },
  {
    kode: "KETUA",
    nama: "Ketua Panitia",
    deskripsi:
      "Koordinator utama SPMB dengan akses penuh pengelolaan pendaftaran, gelombang, guru, dan audit log.",
    permissions: [
      "DASHBOARD_VIEW",
      "PENDAFTAR_READ",
      "PENDAFTAR_READ_ALL",
      "PENDAFTAR_WRITE",
      "VERIFIKASI_MANAGE",
      "GELOMBANG_MANAGE",
      "EXPORT_EXCEL",
      "PENDAFTAR_DELETE",
      "GURU_MANAGE",
      "AUDIT_LOG_VIEW",
    ],
  },
  {
    kode: "SEKRETARIS",
    nama: "Sekretaris",
    deskripsi:
      "Mengelola administrasi pendaftar, verifikasi berkas, jadwal gelombang, dan ekspor data EMIS/RDM.",
    permissions: [
      "DASHBOARD_VIEW",
      "PENDAFTAR_READ",
      "PENDAFTAR_READ_ALL",
      "PENDAFTAR_WRITE",
      "VERIFIKASI_MANAGE",
      "GELOMBANG_MANAGE",
      "EXPORT_EXCEL",
      "GURU_MANAGE",
    ],
  },
  {
    kode: "BENDAHARA",
    nama: "Bendahara",
    deskripsi:
      "Memantau data pendaftar dan mengunduh rekap data calon murid diterima.",
    permissions: [
      "DASHBOARD_VIEW",
      "PENDAFTAR_READ",
      "PENDAFTAR_READ_ALL",
      "EXPORT_EXCEL",
    ],
  },
  {
    kode: "PANITIA_1",
    nama: "Panitia 1",
    deskripsi:
      "Petugas meja pendaftaran & verifikasi berkas jalur reguler gelombang aktif.",
    permissions: [
      "DASHBOARD_VIEW",
      "PENDAFTAR_READ",
      "PENDAFTAR_READ_ALL",
      "PENDAFTAR_WRITE",
      "VERIFIKASI_MANAGE",
      "EXPORT_EXCEL",
    ],
  },
  {
    kode: "PANITIA_2",
    nama: "Panitia 2",
    deskripsi:
      "Petugas input data calon murid format EMIS 4.0 dan pemeriksaan berkas.",
    permissions: [
      "DASHBOARD_VIEW",
      "PENDAFTAR_READ",
      "PENDAFTAR_READ_ALL",
      "PENDAFTAR_WRITE",
      "VERIFIKASI_MANAGE",
    ],
  },
  {
    kode: "PANITIA_3",
    nama: "Panitia 3",
    deskripsi:
      "Petugas pendampingan wali murid dan verifikasi kelengkapan berkas.",
    permissions: [
      "DASHBOARD_VIEW",
      "PENDAFTAR_READ",
      "PENDAFTAR_READ_ALL",
      "PENDAFTAR_WRITE",
      "VERIFIKASI_MANAGE",
    ],
  },
  {
    kode: "ANGGOTA",
    nama: "Anggota",
    deskripsi:
      "Anggota panitia dengan akses pemantauan dashboard dan daftar calon murid.",
    permissions: ["DASHBOARD_VIEW", "PENDAFTAR_READ", "PENDAFTAR_READ_ALL"],
  },
];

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
    // 1. Seed Master Role Dinamis Panitia
    const seededRoles = new Map<string, string>();
    for (const preset of DEFAULT_ROLE_PRESETS) {
      const roleRecord = await prisma.rolePanitia.upsert({
        where: { kode: preset.kode },
        update: {
          nama: preset.nama,
          deskripsi: preset.deskripsi,
          permissions: preset.permissions,
          isActive: true,
        },
        create: {
          kode: preset.kode,
          nama: preset.nama,
          deskripsi: preset.deskripsi,
          permissions: preset.permissions,
          isSystem: true,
          isActive: true,
        },
        select: { id: true, kode: true },
      });
      seededRoles.set(roleRecord.kode, roleRecord.id);
    }

    // 2. Seed Master Data Guru contoh
    const sampleGuruList = [
      {
        nip: "198003152005011004",
        namaLengkap: "Drs. H. Abdul Aziz, M.Pd.I",
        email: "abdul.aziz@mibustanulhuda.sch.id",
        noHpWa: "081234500101",
        jabatanSekolah: "Kepala Madrasah",
        statusKepegawaian: "PNS",
      },
      {
        nip: "198709212019032008",
        namaLengkap: "Umi Kalsum, S.Pd.I",
        email: "umi.kalsum@mibustanulhuda.sch.id",
        noHpWa: "081234500102",
        jabatanSekolah: "Guru Kelas 1",
        statusKepegawaian: "GTY",
      },
      {
        nip: "199211042020121011",
        namaLengkap: "Muhammad Ridwan, S.Pd",
        email: "ridwan@mibustanulhuda.sch.id",
        noHpWa: "081234500103",
        jabatanSekolah: "Operator EMIS & Guru Mapel",
        statusKepegawaian: "GTY",
      },
    ];

    for (const guruItem of sampleGuruList) {
      await prisma.guru.upsert({
        where: { email: guruItem.email },
        update: {
          namaLengkap: guruItem.namaLengkap,
          noHpWa: guruItem.noHpWa,
          jabatanSekolah: guruItem.jabatanSekolah,
          statusKepegawaian: guruItem.statusKepegawaian,
        },
        create: {
          ...guruItem,
          isActive: true,
        },
      });
    }

    // 3. Akun SUPERADMIN & PANITIA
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

    const panitia1RoleId = seededRoles.get("PANITIA_1") ?? null;

    const panitia = await prisma.user.upsert({
      where: { email: "panitia@mibustanulhuda.sch.id" },
      update: {
        name: "Panitia Verifikator",
        role: Role.PANITIA,
        rolePanitiaId: panitia1RoleId,
        isActive: true,
      },
      create: {
        name: "Panitia Verifikator",
        email: "panitia@mibustanulhuda.sch.id",
        passwordHash: panitiaHash,
        role: Role.PANITIA,
        rolePanitiaId: panitia1RoleId,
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
