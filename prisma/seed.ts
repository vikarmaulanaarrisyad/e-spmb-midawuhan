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
  StatusSosialisasi,
} from "../src/generated/prisma/client";
import type { PermissionKey } from "../src/lib/permissions";

interface RolePresetSeed {
  kode: string;
  nama: string;
  deskripsi: string;
  permissions: PermissionKey[];
}

interface GuruSeedAccount {
  nip: string;
  namaLengkap: string;
  email: string;
  noHpWa: string;
  jabatanSekolah: string;
  statusKepegawaian: string;
  roleKode?: string;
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
      "SOSIALISASI_MANAGE",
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
      "SOSIALISASI_MANAGE",
      "GELOMBANG_MANAGE",
      "EXPORT_EXCEL",
      "GURU_MANAGE",
    ],
  },
  {
    kode: "BENDAHARA",
    nama: "Bendahara",
    deskripsi:
      "Memantau data pendaftar, status daftar ulang, dan mengunduh rekap data calon murid diterima.",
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
      "SOSIALISASI_MANAGE",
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
      "SOSIALISASI_MANAGE",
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
      "SOSIALISASI_MANAGE",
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

const FIRST_NAMES_MALE = [
  "Ahmad",
  "Muhammad",
  "Fauzan",
  "Rafi",
  "Zaki",
  "Alif",
  "Rayyan",
  "Naufal",
  "Hafizh",
  "Danial",
  "Ibrahim",
  "Luqman",
  "Yusuf",
  "Salman",
  "Fadhil",
  "Arkan",
  "Farhan",
  "Gibran",
  "Azka",
  "Wildan",
] as const;

const FIRST_NAMES_FEMALE = [
  "Aisyah",
  "Fatimah",
  "Zahra",
  "Nadia",
  "Salma",
  "Khansa",
  "Aulia",
  "Hasna",
  "Nayla",
  "Hafshah",
  "Syifa",
  "Keysha",
  "Balqis",
  "Raisya",
  "Muthia",
  "Safira",
  "Alifah",
  "Humaira",
  "Zulfa",
  "Kamilia",
] as const;

const LAST_NAMES = [
  "Pratama",
  "Hidayah",
  "Ramadhan",
  "Nugroho",
  "Saputra",
  "Maulana",
  "Santoso",
  "Wijaya",
  "Hakim",
  "Permana",
  "Firdaus",
  "Munawaroh",
  "Azizah",
  "Rahmawati",
  "Lestari",
  "Putri",
  "Setiawan",
  "Kurniawan",
  "Mubarok",
  "Syahputra",
] as const;

const DUSUN_LIST = [
  "Dusun Dawuhan Krajan",
  "Dusun Sidakangen",
  "Dusun Karangsari",
  "Dusun Pejaten",
  "Dusun Bojong",
] as const;

const ASAL_TK_LIST = [
  "RA Bustanul Huda Dawuhan",
  "TK Pertiwi Dawuhan",
  "RA Muslimat NU Wanayasa",
  "TK Aisyiyah Bustanul Athfal",
  "KB Tunas Harapan Dawuhan",
] as const;

const PEKERJAAN_AYAH = [
  "Petani / Pekebun",
  "Wiraswasta",
  "Pedagang",
  "Karyawan Swasta",
  "Buruh Harian Lepas",
] as const;

const PEKERJAAN_IBU = [
  "Mengurus Rumah Tangga",
  "Pedagang",
  "Penjahit / Pengrajin",
  "Wiraswasta",
  "Guru PAUD/TK",
] as const;

const REVISION_NOTES = [
  "Scan Kartu Keluarga terpotong di bagian NIK ayah, mohon unggah ulang.",
  "Pas foto berlatar belakang belum merah/biru polos, silakan diperbarui guru.",
  "Nomor KK pada isian belum sesuai dengan dokumen KK terbaru, mohon dicek kembali.",
] as const;

function resolveWorkflowStageForIndex(slotInTeacher: number): {
  status: StatusPendaftaran;
  needsReviewDetails: boolean;
  isAccepted: boolean;
  isSubmitted: boolean;
} {
  // 20 murid per guru:
  // 0..2   (3): DRAFT
  // 3..6   (4): MENUNGGU_VERIFIKASI
  // 7..9   (3): PERLU_PERBAIKAN
  // 10..12 (3): TERVERIFIKASI
  // 13..18 (6): DITERIMA
  // 19     (1): DITOLAK
  if (slotInTeacher <= 2) {
    return {
      status: StatusPendaftaran.DRAFT,
      needsReviewDetails: false,
      isAccepted: false,
      isSubmitted: false,
    };
  }
  if (slotInTeacher <= 6) {
    return {
      status: StatusPendaftaran.MENUNGGU_VERIFIKASI,
      needsReviewDetails: false,
      isAccepted: false,
      isSubmitted: true,
    };
  }
  if (slotInTeacher <= 9) {
    return {
      status: StatusPendaftaran.PERLU_PERBAIKAN,
      needsReviewDetails: true,
      isAccepted: false,
      isSubmitted: true,
    };
  }
  if (slotInTeacher <= 12) {
    return {
      status: StatusPendaftaran.TERVERIFIKASI,
      needsReviewDetails: true,
      isAccepted: false,
      isSubmitted: true,
    };
  }
  if (slotInTeacher <= 18) {
    return {
      status: StatusPendaftaran.DITERIMA,
      needsReviewDetails: true,
      isAccepted: true,
      isSubmitted: true,
    };
  }
  return {
    status: StatusPendaftaran.DITOLAK,
    needsReviewDetails: true,
    isAccepted: false,
    isSubmitted: true,
  };
}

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
    // 0. Seed Profil Pengaturan Madrasah default
    await prisma.pengaturanMadrasah.upsert({
      where: { id: "DEFAULT" },
      update: {},
      create: {
        id: "DEFAULT",
        namaMadrasah: "MI Bustanul Huda Dawuhan",
        npsn: "60711234",
        alamatMadrasah:
          "Desa Dawuhan, Kec. Wanayasa, Kab. Banjarnegara, Jawa Tengah 53457",
        noWaPanitia: "6281234567890",
        jamLayanan: "Senin – Sabtu pukul 07.30 – 13.00 WIB",
        tahunAjaranAktif: "2026/2027",
        namaKepalaMadrasah: "Afwah, S.Ag & Heni Fujiati, S.Pd.I",
        nipKepalaMadrasah: "-",
        namaKetuaPanitia: "Panitia Penerimaan Murid Baru",
        namaMi01: "MI Bustanul Huda 01 Dawuhan",
        npsnMi01: "",
        kepalaMi01: "Afwah, S.Ag",
        nipKepalaMi01: "-",
        namaMi02: "MI Bustanul Huda 02 Dawuhan",
        npsnMi02: "",
        kepalaMi02: "Heni Fujiati, S.Pd.I",
        nipKepalaMi02: "-",
      },
    });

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

    const timInputRoleId = seededRoles.get("TIM_INPUT") ?? null;
    const verifikatorRoleId = seededRoles.get("VERIFIKATOR") ?? null;
    const panitia1RoleId = seededRoles.get("PANITIA_1") ?? null;

    // 2. Hash password simulasi
    const [superadminHash, panitiaHash, verifikatorHash, guruHash] =
      await Promise.all([
        bcrypt.hash(adminPassword, 12),
        bcrypt.hash("PanitiaSPMB2026!", 12),
        bcrypt.hash("Verifikator2026!", 12),
        bcrypt.hash("GuruSPMB2026!", 12),
      ]);

    // 3. Akun Superadmin, Panitia 1, dan Tim Verifikator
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
      select: { id: true, email: true, name: true },
    });

    const panitia1User = await prisma.user.upsert({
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
      select: { id: true, email: true, name: true },
    });

    const verifikatorUser = await prisma.user.upsert({
      where: { email: "verifikator@mibustanulhuda.sch.id" },
      update: {
        name: "Tim Verifikator Madrasah",
        role: Role.PANITIA,
        rolePanitiaId: verifikatorRoleId,
        isActive: true,
      },
      create: {
        name: "Tim Verifikator Madrasah",
        email: "verifikator@mibustanulhuda.sch.id",
        passwordHash: verifikatorHash,
        role: Role.PANITIA,
        rolePanitiaId: verifikatorRoleId,
        isActive: true,
      },
      select: { id: true, email: true, name: true },
    });

    // 4. Master Data Guru + Akun Login 5 Guru Penginput (TIM_INPUT)
    const guruByEmail = new Map<string, string>();
    const kepmadGuru = await prisma.guru.upsert({
      where: { email: "abdul.aziz@mibustanulhuda.sch.id" },
      update: {
        namaLengkap: "Drs. H. Abdul Aziz, M.Pd.I",
        noHpWa: "081234500101",
        jabatanSekolah: "Kepala Madrasah",
        statusKepegawaian: "PNS",
      },
      create: {
        nip: "198003152005011004",
        namaLengkap: "Drs. H. Abdul Aziz, M.Pd.I",
        email: "abdul.aziz@mibustanulhuda.sch.id",
        noHpWa: "081234500101",
        jabatanSekolah: "Kepala Madrasah",
        statusKepegawaian: "PNS",
        isActive: true,
      },
      select: { id: true, email: true },
    });
    guruByEmail.set(kepmadGuru.email, kepmadGuru.id);

    const inputTeacherSeeds: readonly GuruSeedAccount[] = [
      {
        nip: "198709212019032008",
        namaLengkap: "Umi Kalsum, S.Pd.I",
        email: "umi.kalsum@mibustanulhuda.sch.id",
        noHpWa: "081234500102",
        jabatanSekolah: "Guru Kelas 1A",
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
      {
        nip: "199004182018012005",
        namaLengkap: "Siti Fatimah, S.Pd.I",
        email: "siti.fatimah@mibustanulhuda.sch.id",
        noHpWa: "081234500104",
        jabatanSekolah: "Guru Kelas 1B",
        statusKepegawaian: "GTY",
      },
      {
        nip: "199306102021011007",
        namaLengkap: "Ahmad Fauzi, S.Pd",
        email: "ahmad.fauzi@mibustanulhuda.sch.id",
        noHpWa: "081234500105",
        jabatanSekolah: "Guru PJOK & Kesiswaan",
        statusKepegawaian: "GTT",
      },
      {
        nip: "199502252022032009",
        namaLengkap: "Nurul Hidayah, S.Pd.I",
        email: "nurul.hidayah@mibustanulhuda.sch.id",
        noHpWa: "081234500106",
        jabatanSekolah: "Pendamping PPDB & Guru Qurdis",
        statusKepegawaian: "GTY",
      },
    ];

    const teacherUsers: Array<{ id: string; name: string; email: string }> = [];

    for (const guruSeed of inputTeacherSeeds) {
      const userAccount = await prisma.user.upsert({
        where: { email: guruSeed.email },
        update: {
          name: guruSeed.namaLengkap,
          role: Role.PANITIA,
          rolePanitiaId: timInputRoleId,
          isActive: true,
        },
        create: {
          name: guruSeed.namaLengkap,
          email: guruSeed.email,
          passwordHash: guruHash,
          role: Role.PANITIA,
          rolePanitiaId: timInputRoleId,
          isActive: true,
        },
        select: { id: true, name: true, email: true },
      });

      const createdGuru = await prisma.guru.upsert({
        where: { email: guruSeed.email },
        update: {
          namaLengkap: guruSeed.namaLengkap,
          noHpWa: guruSeed.noHpWa,
          jabatanSekolah: guruSeed.jabatanSekolah,
          statusKepegawaian: guruSeed.statusKepegawaian,
          userId: userAccount.id,
          isActive: true,
        },
        create: {
          nip: guruSeed.nip,
          namaLengkap: guruSeed.namaLengkap,
          email: guruSeed.email,
          noHpWa: guruSeed.noHpWa,
          jabatanSekolah: guruSeed.jabatanSekolah,
          statusKepegawaian: guruSeed.statusKepegawaian,
          userId: userAccount.id,
          isActive: true,
        },
        select: { id: true, email: true },
      });
      guruByEmail.set(createdGuru.email, createdGuru.id);

      teacherUsers.push(userAccount);
    }

    // 5. Gelombang Pendaftaran Aktif & Gelombang Berikutnya
    const now = new Date();
    const startDate1 = new Date(now);
    startDate1.setUTCDate(startDate1.getUTCDate() - 14);
    startDate1.setUTCHours(0, 0, 0, 0);

    const endDate1 = new Date(now);
    endDate1.setUTCDate(endDate1.getUTCDate() + 60);
    endDate1.setUTCHours(23, 59, 59, 999);

    const existingWave1 = await prisma.gelombangPendaftaran.findFirst({
      where: { nama: "Gelombang 1", tahunAjaran: "2026/2027" },
    });

    const gelombang1 = existingWave1
      ? await prisma.gelombangPendaftaran.update({
          where: { id: existingWave1.id },
          data: {
            isActive: true,
            tanggalMulai: startDate1,
            tanggalSelesai: endDate1,
            kuota: 120,
          },
        })
      : await prisma.gelombangPendaftaran.create({
          data: {
            nama: "Gelombang 1",
            tahunAjaran: "2026/2027",
            tanggalMulai: startDate1,
            tanggalSelesai: endDate1,
            kuota: 120,
            isActive: true,
            deskripsi:
              "Pendaftaran murid baru jalur reguler Tahun Ajaran 2026/2027.",
          },
        });

    const startDate2 = new Date(endDate1);
    startDate2.setUTCDate(startDate2.getUTCDate() + 1);
    const endDate2 = new Date(startDate2);
    endDate2.setUTCDate(endDate2.getUTCDate() + 30);

    const existingWave2 = await prisma.gelombangPendaftaran.findFirst({
      where: { nama: "Gelombang 2", tahunAjaran: "2026/2027" },
    });
    if (!existingWave2) {
      await prisma.gelombangPendaftaran.create({
        data: {
          nama: "Gelombang 2",
          tahunAjaran: "2026/2027",
          tanggalMulai: startDate2,
          tanggalSelesai: endDate2,
          kuota: 60,
          isActive: false,
          deskripsi: "Gelombang lanjutan pemenuhan rombongan belajar.",
        },
      });
    }

    // 6. Simulasi 100 Calon Murid (20 murid per Guru x 5 Guru)
    const statusSummary: Record<StatusPendaftaran, number> = {
      DRAFT: 0,
      MENUNGGU_VERIFIKASI: 0,
      PERLU_PERBAIKAN: 0,
      TERVERIFIKASI: 0,
      DITERIMA: 0,
      DITOLAK: 0,
    };
    let nisCounter = 1;
    let daftarUlangDoneCount = 0;

    for (let idx = 0; idx < 100; idx += 1) {
      const seqNum = idx + 1;
      const teacherIndex = Math.floor(idx / 20); // 0..4
      const slotInTeacher = idx % 20; // 0..19
      const guru = teacherUsers[teacherIndex];

      const nomorPendaftaran = `SPMB-2026-${String(seqNum).padStart(4, "0")}`;
      const isMale = seqNum % 2 === 1;
      const firstName = isMale
        ? FIRST_NAMES_MALE[idx % FIRST_NAMES_MALE.length]
        : FIRST_NAMES_FEMALE[idx % FIRST_NAMES_FEMALE.length];
      const lastName =
        LAST_NAMES[(idx * 3 + teacherIndex) % LAST_NAMES.length];
      const namaLengkap = `${firstName} ${lastName}`;

      const birthDay = String(((idx * 3) % 28) + 1).padStart(2, "0");
      const birthMonth = String(((idx * 5) % 12) + 1).padStart(2, "0");
      const tanggalLahir = new Date(`2019-${birthMonth}-${birthDay}T00:00:00.000Z`);

      // NIK unik 16 digit berbasis urutan
      const nikDay = isMale ? birthDay : String(Number(birthDay) + 40).padStart(2, "0");
      const nik = `330401${nikDay}${birthMonth}19${String(seqNum).padStart(4, "0")}`;
      const noKk = `330401050516${String(seqNum).padStart(4, "0")}`;

      const stage = resolveWorkflowStageForIndex(slotInTeacher);
      statusSummary[stage.status] += 1;

      const createdAt = new Date(now);
      createdAt.setUTCDate(createdAt.getUTCDate() - Math.max(1, 15 - (idx % 12)));

      const submittedAt = stage.isSubmitted
        ? new Date(createdAt.getTime() + 1000 * 60 * 60 * 4)
        : null;
      const verifiedAt = stage.needsReviewDetails
        ? new Date(createdAt.getTime() + 1000 * 60 * 60 * 24)
        : null;

      let catatanVerifikasi: string | null = null;
      if (stage.status === StatusPendaftaran.PERLU_PERBAIKAN) {
        catatanVerifikasi =
          REVISION_NOTES[(idx + teacherIndex) % REVISION_NOTES.length];
      } else if (stage.status === StatusPendaftaran.TERVERIFIKASI) {
        catatanVerifikasi =
          "Biodata EMIS dan berkas persyaratan lengkap serta valid.";
      } else if (stage.status === StatusPendaftaran.DITERIMA) {
        catatanVerifikasi =
          "Lolos verifikasi dan dinyatakan Diterima di MI Bustanul Huda Dawuhan.";
      } else if (stage.status === StatusPendaftaran.DITOLAK) {
        catatanVerifikasi =
          "Usia calon murid belum memenuhi batas minimal PPDB tahun berjalan.";
      }

      // Dari 30 murid DITERIMA: 20 sudah daftar ulang + dapat kelas & NIS lokal; 10 menunggu daftar ulang
      let isDaftarUlang = false;
      let tanggalDaftarUlang: Date | null = null;
      let kelasPenempatan: string | null = null;
      let nisMadrasah: string | null = null;
      let catatanDaftarUlang: string | null = null;

      if (stage.isAccepted) {
        const acceptedSlotInTeacher = slotInTeacher - 13; // 0..5 (6 per teacher)
        if (acceptedSlotInTeacher < 4) {
          // 4 dari 6 per guru = 20 murid sudah daftar ulang lengkap
          isDaftarUlang = true;
          tanggalDaftarUlang = new Date(
            (verifiedAt ?? now).getTime() + 1000 * 60 * 60 * 48
          );
          kelasPenempatan = nisCounter % 2 === 1 ? "1A" : "1B";
          nisMadrasah = `2627${String(nisCounter).padStart(3, "0")}`;
          nisCounter += 1;
          daftarUlangDoneCount += 1;
          catatanDaftarUlang = "Registrasi ulang selesai, ukuran seragam M.";
        }
      }

      const dusun = DUSUN_LIST[idx % DUSUN_LIST.length];
      const rt = String((idx % 6) + 1).padStart(3, "0");
      const rw = String((idx % 3) + 1).padStart(3, "0");
      const namaAyah = `Bpk. ${LAST_NAMES[(idx + 2) % LAST_NAMES.length]} ${firstName.slice(0, 3)}`;
      const namaIbu = `Ibu ${FIRST_NAMES_FEMALE[(idx + 4) % FIRST_NAMES_FEMALE.length]}`;

      const pendaftar = await prisma.pendaftar.upsert({
        where: { nomorPendaftaran },
        update: {
          gelombangId: gelombang1.id,
          namaLengkap,
          nik,
          noKk,
          tempatLahir: "Banjarnegara",
          tanggalLahir,
          jenisKelamin: isMale ? JenisKelamin.LAKI_LAKI : JenisKelamin.PEREMPUAN,
          asalSekolah: ASAL_TK_LIST[idx % ASAL_TK_LIST.length],
          alamat: `${dusun} RT ${rt} RW ${rw}, Desa Dawuhan, Kec. Wanayasa, Kab. Banjarnegara`,
          rt,
          rw,
          desaKelurahan: "Dawuhan",
          kecamatan: "Wanayasa",
          kabupaten: "Banjarnegara",
          provinsi: "Jawa Tengah",
          kodePos: "53457",
          namaKepalaKeluarga: namaAyah,
          namaAyah,
          statusAyah: "Masih Hidup",
          nikAyah: `330401110485${String(seqNum).padStart(4, "0")}`,
          pendidikanAyah: "SLTA / Sederajat",
          pekerjaanAyah: PEKERJAAN_AYAH[idx % PEKERJAAN_AYAH.length],
          penghasilanAyah: "Rp 1.000.000 - Rp 2.000.000",
          namaIbu,
          statusIbu: "Masih Hidup",
          nikIbu: `330401550888${String(seqNum).padStart(4, "0")}`,
          pendidikanIbu: "SLTA / Sederajat",
          pekerjaanIbu: PEKERJAAN_IBU[idx % PEKERJAAN_IBU.length],
          penghasilanIbu: "Tidak Berpenghasilan",
          noHpWa: `081327${String(100000 + seqNum)}`,
          penanggungJawabId: guru.id,
          submittedAt,
          status: stage.status,
          catatanVerifikasi,
          verifiedById: stage.needsReviewDetails ? verifikatorUser.id : null,
          verifiedAt,
          isDaftarUlang,
          tanggalDaftarUlang,
          kelasPenempatan,
          nisMadrasah,
          catatanDaftarUlang,
        },
        create: {
          nomorPendaftaran,
          gelombangId: gelombang1.id,
          namaLengkap,
          nik,
          nisn: seqNum % 3 === 0 ? `019${String(4500000 + seqNum)}` : null,
          noKk,
          tempatLahir: "Banjarnegara",
          tanggalLahir,
          jenisKelamin: isMale ? JenisKelamin.LAKI_LAKI : JenisKelamin.PEREMPUAN,
          asalSekolah: ASAL_TK_LIST[idx % ASAL_TK_LIST.length],
          alamat: `${dusun} RT ${rt} RW ${rw}, Desa Dawuhan, Kec. Wanayasa, Kab. Banjarnegara`,
          rt,
          rw,
          desaKelurahan: "Dawuhan",
          kecamatan: "Wanayasa",
          kabupaten: "Banjarnegara",
          provinsi: "Jawa Tengah",
          kodePos: "53457",
          namaKepalaKeluarga: namaAyah,
          namaAyah,
          statusAyah: "Masih Hidup",
          nikAyah: `330401110485${String(seqNum).padStart(4, "0")}`,
          pendidikanAyah: "SLTA / Sederajat",
          pekerjaanAyah: PEKERJAAN_AYAH[idx % PEKERJAAN_AYAH.length],
          penghasilanAyah: "Rp 1.000.000 - Rp 2.000.000",
          namaIbu,
          statusIbu: "Masih Hidup",
          nikIbu: `330401550888${String(seqNum).padStart(4, "0")}`,
          pendidikanIbu: "SLTA / Sederajat",
          pekerjaanIbu: PEKERJAAN_IBU[idx % PEKERJAAN_IBU.length],
          penghasilanIbu: "Tidak Berpenghasilan",
          noHpWa: `081327${String(100000 + seqNum)}`,
          driveFolderId: `SIMULASI_FOLDER_${String(seqNum).padStart(4, "0")}`,
          penanggungJawabId: guru.id,
          submittedAt,
          status: stage.status,
          catatanVerifikasi,
          verifiedById: stage.needsReviewDetails ? verifikatorUser.id : null,
          verifiedAt,
          isDaftarUlang,
          tanggalDaftarUlang,
          kelasPenempatan,
          nisMadrasah,
          catatanDaftarUlang,
          createdAt,
        },
        select: { id: true },
      });

      // Sinkronkan dokumen simulasi per pendaftar (idempotent via unique [pendaftarId, jenis])
      const docStatusKk =
        stage.status === StatusPendaftaran.PERLU_PERBAIKAN
          ? StatusDokumen.TIDAK_VALID
          : stage.status === StatusPendaftaran.TERVERIFIKASI ||
              stage.status === StatusPendaftaran.DITERIMA
            ? StatusDokumen.VALID
            : StatusDokumen.BELUM_DIVERIFIKASI;

      const docStatusOther =
        stage.status === StatusPendaftaran.TERVERIFIKASI ||
        stage.status === StatusPendaftaran.DITERIMA
          ? StatusDokumen.VALID
          : StatusDokumen.BELUM_DIVERIFIKASI;

      const docs = [
        {
          jenis: JenisDokumen.KARTU_KELUARGA,
          namaFile: `KK_${nomorPendaftaran}.jpg`,
          mimeType: "image/jpeg",
          ukuranByte: 410000 + (seqNum % 50) * 1024,
          driveFileId: `SIMULASI_FILE_KK_${String(seqNum).padStart(4, "0")}`,
          status: docStatusKk,
          catatan:
            docStatusKk === StatusDokumen.TIDAK_VALID
              ? "Perlu unggah ulang foto KK yang lebih jelas."
              : null,
        },
        {
          jenis: JenisDokumen.AKTA_KELAHIRAN,
          namaFile: `AKTA_${nomorPendaftaran}.jpg`,
          mimeType: "image/jpeg",
          ukuranByte: 365000 + (seqNum % 40) * 1024,
          driveFileId: `SIMULASI_FILE_AKTA_${String(seqNum).padStart(4, "0")}`,
          status: docStatusOther,
          catatan: null,
        },
        {
          jenis: JenisDokumen.PAS_FOTO,
          namaFile: `FOTO_${nomorPendaftaran}.png`,
          mimeType: "image/png",
          ukuranByte: 195000 + (seqNum % 30) * 1024,
          driveFileId: `SIMULASI_FILE_FOTO_${String(seqNum).padStart(4, "0")}`,
          status: docStatusOther,
          catatan: null,
        },
      ];

      for (const doc of docs) {
        await prisma.dokumenPendaftar.upsert({
          where: {
            pendaftarId_jenis: {
              pendaftarId: pendaftar.id,
              jenis: doc.jenis,
            },
          },
          update: {
            namaFile: doc.namaFile,
            status: doc.status,
            catatan: doc.catatan,
          },
          create: {
            pendaftarId: pendaftar.id,
            jenis: doc.jenis,
            namaFile: doc.namaFile,
            mimeType: doc.mimeType,
            ukuranByte: doc.ukuranByte,
            driveFileId: doc.driveFileId,
            status: doc.status,
            catatan: doc.catatan,
          },
        });
      }
    }

    // 7. Seed Target Surat Sosialisasi TK/RA di sekitar Dawuhan & Wanayasa beserta Petugas Ditunjuk
    const sosialisasiSeeds = [
      {
        nomorSurat: "001/SPMB-SOS/MI-BH/2026",
        namaTkRa: "RA Bustanul Huda Dawuhan",
        npsn: "69742101",
        alamat: "Dusun Dawuhan Krajan RT 01 RW 01, Desa Dawuhan, Kec. Wanayasa",
        namaKepalaTk: "Siti Khotimah, S.Pd.AUD",
        noHpKontak: "081327550001",
        tanggalKunjungan: new Date("2026-12-23T00:00:00.000Z"),
        waktuKunjungan: "08.30 – 10.00 WIB",
        tempat: "Ruang Kelas B RA Bustanul Huda Dawuhan",
        timPelaksana: "Umi Kalsum, S.Pd.I & Nurul Hidayah, S.Pd.I",
        jumlahSiswaTk: 28,
        status: StatusSosialisasi.SELESAI,
        catatanHasil: "Kunjungan lancar, brosur dibagikan ke seluruh wali murid.",
        petugasEmails: [
          { email: "umi.kalsum@mibustanulhuda.sch.id", peran: "Ketua Tim" },
          {
            email: "nurul.hidayah@mibustanulhuda.sch.id",
            peran: "Petugas Sosialisasi",
          },
        ],
      },
      {
        nomorSurat: "002/SPMB-SOS/MI-BH/2026",
        namaTkRa: "TK Pertiwi Dawuhan",
        npsn: "20345210",
        alamat: "Dusun Sidakangen RT 03 RW 02, Desa Dawuhan, Kec. Wanayasa",
        namaKepalaTk: "Sri Wahyuni, S.Pd",
        noHpKontak: "081327550002",
        tanggalKunjungan: new Date("2026-12-26T00:00:00.000Z"),
        waktuKunjungan: "08.30 – 10.00 WIB",
        tempat: "Aula TK Pertiwi Dawuhan",
        timPelaksana: "Muhammad Ridwan, S.Pd & Siti Fatimah, S.Pd.I",
        jumlahSiswaTk: 24,
        status: StatusSosialisasi.TERKIRIM,
        catatanHasil: "Surat sudah diterima kepala TK, dijadwalkan hadir.",
        petugasEmails: [
          { email: "ridwan@mibustanulhuda.sch.id", peran: "Ketua Tim" },
          {
            email: "siti.fatimah@mibustanulhuda.sch.id",
            peran: "Petugas Sosialisasi",
          },
        ],
      },
      {
        nomorSurat: "003/SPMB-SOS/MI-BH/2026",
        namaTkRa: "RA Muslimat NU Wanayasa",
        npsn: "69742105",
        alamat: "Jl. Raya Wanayasa KM 2, Kec. Wanayasa, Kab. Banjarnegara",
        namaKepalaTk: "Hj. Nafisah, S.Pd.I",
        noHpKontak: "081327550003",
        tanggalKunjungan: new Date("2026-12-28T00:00:00.000Z"),
        waktuKunjungan: "09.00 – 10.30 WIB",
        tempat: "Halaman & Ruang RA Muslimat NU",
        timPelaksana: "Drs. H. Abdul Aziz, M.Pd.I & Ahmad Fauzi, S.Pd",
        jumlahSiswaTk: 32,
        status: StatusSosialisasi.TERKIRIM,
        catatanHasil: null,
        petugasEmails: [
          { email: "abdul.aziz@mibustanulhuda.sch.id", peran: "Ketua Tim" },
          {
            email: "ahmad.fauzi@mibustanulhuda.sch.id",
            peran: "Petugas Sosialisasi",
          },
        ],
      },
      {
        nomorSurat: "004/SPMB-SOS/MI-BH/2026",
        namaTkRa: "TK Aisyiyah Bustanul Athfal Wanayasa",
        npsn: "20345218",
        alamat: "Desa Wanayasa RT 02 RW 03, Kec. Wanayasa",
        namaKepalaTk: "Endang Lestari, S.Pd.AUD",
        noHpKontak: "081327550004",
        tanggalKunjungan: new Date("2026-12-30T00:00:00.000Z"),
        waktuKunjungan: "08.30 – 09.45 WIB",
        tempat: "Ruang Pertemuan TK ABA",
        timPelaksana: "Siti Fatimah, S.Pd.I & Umi Kalsum, S.Pd.I",
        jumlahSiswaTk: 22,
        status: StatusSosialisasi.RENCANA,
        catatanHasil: null,
        petugasEmails: [
          { email: "siti.fatimah@mibustanulhuda.sch.id", peran: "Ketua Tim" },
          {
            email: "umi.kalsum@mibustanulhuda.sch.id",
            peran: "Dokumentasi & Brosur",
          },
        ],
      },
      {
        nomorSurat: "005/SPMB-SOS/MI-BH/2026",
        namaTkRa: "KB / TK Tunas Harapan Dawuhan",
        npsn: "69881209",
        alamat: "Dusun Karangsari RT 04 RW 01, Desa Dawuhan, Kec. Wanayasa",
        namaKepalaTk: "Ratna Dewi, S.Pd",
        noHpKontak: "081327550005",
        tanggalKunjungan: new Date("2027-01-04T00:00:00.000Z"),
        waktuKunjungan: "08.30 – 10.00 WIB",
        tempat: "KB / TK Tunas Harapan Dawuhan",
        timPelaksana: "Ahmad Fauzi, S.Pd & Nurul Hidayah, S.Pd.I",
        jumlahSiswaTk: 18,
        status: StatusSosialisasi.RENCANA,
        catatanHasil: null,
        petugasEmails: [
          { email: "ahmad.fauzi@mibustanulhuda.sch.id", peran: "Ketua Tim" },
          {
            email: "nurul.hidayah@mibustanulhuda.sch.id",
            peran: "Petugas Sosialisasi",
          },
        ],
      },
    ];

    for (const target of sosialisasiSeeds) {
      const { petugasEmails, ...targetData } = target;
      const savedTarget = await prisma.targetSosialisasi.upsert({
        where: { nomorSurat: targetData.nomorSurat },
        update: targetData,
        create: targetData,
        select: { id: true },
      });

      for (const p of petugasEmails) {
        const guruId = guruByEmail.get(p.email);
        if (!guruId) continue;
        await prisma.targetSosialisasiPetugas.upsert({
          where: {
            sosialisasiId_guruId: {
              sosialisasiId: savedTarget.id,
              guruId,
            },
          },
          update: { peran: p.peran },
          create: {
            sosialisasiId: savedTarget.id,
            guruId,
            peran: p.peran,
          },
        });
      }
    }

    // 8. Sample Audit Log Simulasi jika masih kosong
    const auditCount = await prisma.auditLog.count();
    if (auditCount === 0) {
      await prisma.auditLog.createMany({
        data: [
          {
            userId: teacherUsers[0].id,
            action: "ADMIN_IMPORT_PENDAFTAR_EXCEL",
            targetType: "PENDAFTAR",
            targetId: "SIMULASI_100_MURID",
            details: {
              guruCount: teacherUsers.length,
              totalMuridSimulasi: 100,
              catatan: "Simulasi 20 murid per guru (total 100 calon murid).",
            },
          },
          {
            userId: verifikatorUser.id,
            action: "BULK_ADVANCE_STAGE",
            targetType: "PENDAFTAR",
            targetId: "BATCH_SIMULASI_DITERIMA",
            details: {
              targetStatus: "DITERIMA",
              updatedCount: statusSummary.DITERIMA,
            },
          },
          {
            userId: verifikatorUser.id,
            action: "BULK_AUTO_DISTRIBUTE_KELAS",
            targetType: "PENDAFTAR_DITERIMA",
            targetId: "1A,1B",
            details: {
              daftarUlangSelesai: daftarUlangDoneCount,
              rombel: ["1A", "1B"],
            },
          },
        ],
      });
    }

    console.info("Seed simulasi 100 murid berhasil:", {
      superadmin: superadmin.email,
      verifikator: [verifikatorUser.email, panitia1User.email],
      guruPenginput: teacherUsers.map((g) => g.email),
      gelombangAktif: `${gelombang1.nama} (Kuota ${gelombang1.kuota})`,
      totalMuridSimulasi: 100,
      distribusiStatus: statusSummary,
      pascaDiterima: {
        totalDiterima: statusSummary.DITERIMA,
        sudahDaftarUlangDanKelas: daftarUlangDoneCount,
        belumDaftarUlang: statusSummary.DITERIMA - daftarUlangDoneCount,
      },
      akunSimulasiPassword: {
        superadmin: adminPassword,
        verifikator: "Verifikator2026!",
        panitia1: "PanitiaSPMB2026!",
        guruPenginput: "GuruSPMB2026!",
      },
    });
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Gagal menjalankan seed database:", error);
  process.exit(1);
});
