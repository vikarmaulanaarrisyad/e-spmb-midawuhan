import ExcelJS from "exceljs";
import type { StatusPendaftaran } from "@/generated/prisma/client";
import {
  createAdminPendaftarAuditLog,
  createPendaftarByAdminRecord,
  findGelombangByIdSimple,
  findLastNomorPendaftaranByPrefix,
  findPendaftarByNikExcludeId,
  lockGelombangAndCheckQuota,
  runInTransaction,
} from "@/features/pendaftar-admin/repository";
import {
  adminPendaftarEmisSchema,
  type ImportPendaftarOptionsInput,
} from "@/features/pendaftar-admin/schema";

export interface ImportPendaftarRowError {
  row: number;
  identifier: string;
  message: string;
}

export interface ImportPendaftarSummary {
  totalRows: number;
  insertedCount: number;
  skippedCount: number;
  statusApplied: "DRAFT" | "MENUNGGU_VERIFIKASI";
  errors: ImportPendaftarRowError[];
}

interface TemplateColumnDef {
  header: string;
  key: string;
  width: number;
  isText?: boolean;
}

const TEMPLATE_COLUMNS: readonly TemplateColumnDef[] = [
  { header: "Nama Lengkap *", key: "namaLengkap", width: 28 },
  { header: "NIK Siswa (16 Digit) *", key: "nik", width: 22, isText: true },
  { header: "No. KK (16 Digit) *", key: "noKk", width: 22, isText: true },
  { header: "Tempat Lahir *", key: "tempatLahir", width: 20 },
  { header: "Tanggal Lahir (YYYY-MM-DD) *", key: "tanggalLahir", width: 24, isText: true },
  { header: "Jenis Kelamin (L/P) *", key: "jenisKelamin", width: 20 },
  { header: "Alamat Lengkap *", key: "alamat", width: 34 },
  { header: "Nama Ayah *", key: "namaAyah", width: 24 },
  { header: "Nama Ibu *", key: "namaIbu", width: 24 },
  { header: "No. HP / WA Aktif *", key: "noHpWa", width: 20, isText: true },
  { header: "NISN (10 Digit)", key: "nisn", width: 16, isText: true },
  { header: "No. Akta Lahir", key: "noAktaLahir", width: 22, isText: true },
  { header: "Agama", key: "agama", width: 14 },
  { header: "Kewarganegaraan", key: "kewarganegaraan", width: 16 },
  { header: "Anak Ke", key: "anakKe", width: 10 },
  { header: "Jumlah Saudara", key: "jumlahSaudara", width: 14 },
  { header: "Cita-Cita", key: "citaCita", width: 18 },
  { header: "Hobi", key: "hobi", width: 18 },
  { header: "Tinggal Bersama", key: "tinggalDengan", width: 20 },
  { header: "Jarak ke Madrasah", key: "jarakKeSekolah", width: 18 },
  { header: "Transportasi", key: "transportasi", width: 18 },
  { header: "Asal TK / RA", key: "asalSekolah", width: 24 },
  { header: "NPSN Asal (8 Digit)", key: "npsnAsal", width: 18, isText: true },
  { header: "No. KIP / PKH / KKS", key: "noKip", width: 20, isText: true },
  { header: "RT", key: "rt", width: 8, isText: true },
  { header: "RW", key: "rw", width: 8, isText: true },
  { header: "Desa / Kelurahan", key: "desaKelurahan", width: 20 },
  { header: "Kecamatan", key: "kecamatan", width: 20 },
  { header: "Kabupaten / Kota", key: "kabupaten", width: 20 },
  { header: "Provinsi", key: "provinsi", width: 18 },
  { header: "Kode Pos", key: "kodePos", width: 12, isText: true },
  { header: "Nama Kepala Keluarga", key: "namaKepalaKeluarga", width: 24 },
  { header: "Status Ayah", key: "statusAyah", width: 16 },
  { header: "NIK Ayah (16 Digit)", key: "nikAyah", width: 20, isText: true },
  { header: "Tempat Lahir Ayah", key: "tempatLahirAyah", width: 18 },
  { header: "Tgl Lahir Ayah (YYYY-MM-DD)", key: "tanggalLahirAyah", width: 24, isText: true },
  { header: "Pendidikan Ayah", key: "pendidikanAyah", width: 18 },
  { header: "Pekerjaan Ayah", key: "pekerjaanAyah", width: 20 },
  { header: "Penghasilan Ayah", key: "penghasilanAyah", width: 22 },
  { header: "Status Ibu", key: "statusIbu", width: 16 },
  { header: "NIK Ibu (16 Digit)", key: "nikIbu", width: 20, isText: true },
  { header: "Tempat Lahir Ibu", key: "tempatLahirIbu", width: 18 },
  { header: "Tgl Lahir Ibu (YYYY-MM-DD)", key: "tanggalLahirIbu", width: 24, isText: true },
  { header: "Pendidikan Ibu", key: "pendidikanIbu", width: 18 },
  { header: "Pekerjaan Ibu", key: "pekerjaanIbu", width: 20 },
  { header: "Penghasilan Ibu", key: "penghasilanIbu", width: 22 },
  { header: "Nama Wali", key: "namaWali", width: 22 },
  { header: "NIK Wali (16 Digit)", key: "nikWali", width: 20, isText: true },
  { header: "Hubungan Wali", key: "hubunganWali", width: 18 },
  { header: "Pendidikan Wali", key: "pendidikanWali", width: 18 },
  { header: "Pekerjaan Wali", key: "pekerjaanWali", width: 20 },
  { header: "Penghasilan Wali", key: "penghasilanWali", width: 22 },
  { header: "Email Orang Tua", key: "emailOrtu", width: 26 },
];

function getCellText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) {
    return "";
  }
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return String(value).trim();
  }
  if (typeof value === "object") {
    if ("error" in value) {
      return "";
    }
    if ("richText" in value && Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text).join("").trim();
    }
    if ("text" in value) {
      if (typeof value.text === "string") {
        return value.text.trim();
      }
      if (
        value.text &&
        typeof value.text === "object" &&
        "richText" in value.text &&
        Array.isArray(
          (value.text as { richText?: Array<{ text: string }> }).richText
        )
      ) {
        return (value.text as { richText: Array<{ text: string }> }).richText
          .map((part) => part.text)
          .join("")
          .trim();
      }
    }
    if ("result" in value && value.result !== undefined && value.result !== null) {
      if (typeof value.result === "object" && "error" in value.result) {
        return "";
      }
      if (value.result instanceof Date) {
        return value.result.toISOString().slice(0, 10);
      }
      return String(value.result).trim();
    }
  }
  return "";
}

function normalizeGenderInput(raw: string): "LAKI_LAKI" | "PEREMPUAN" | "" {
  const upper = raw.trim().toUpperCase().replace(/\s+/g, "-");
  if (upper === "L" || upper === "LAKI-LAKI" || upper === "LAKI_LAKI") {
    return "LAKI_LAKI";
  }
  if (upper === "P" || upper === "PEREMPUAN") {
    return "PEREMPUAN";
  }
  return "";
}

function nullableStr(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function nullableInt(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  const num = Number(trimmed);
  return Number.isInteger(num) ? num : null;
}

function nullableDate(value: string): Date | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  const date = new Date(`${trimmed}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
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

/**
 * Menghasilkan file Template Excel (.xlsx) untuk input calon murid baru format EMIS 4.0 & KK oleh Tim Guru.
 */
export async function generatePendaftarTemplateWorkbookBuffer(): Promise<{
  buffer: Buffer;
  filename: string;
}> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "SPMB MI Bustanul Huda Dawuhan";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Data Calon Murid", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  sheet.columns = TEMPLATE_COLUMNS.map((col) => ({
    header: col.header,
    key: col.key,
    width: col.width,
  }));

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF059669" },
  };
  headerRow.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
  headerRow.height = 30;

  TEMPLATE_COLUMNS.forEach((col, index) => {
    if (col.isText) {
      sheet.getColumn(index + 1).numFmt = "@";
    }
  });

  const guideSheet = workbook.addWorksheet("Panduan Pengisian");
  guideSheet.columns = [
    { header: "Panduan Pengisian Template Murid (EMIS 4.0 & KK)", key: "info", width: 85 },
  ];
  const guideHeader = guideSheet.getRow(1);
  guideHeader.font = { bold: true, color: { argb: "FFFFFFFF" } };
  guideHeader.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF0F172A" },
  };
  guideHeader.height = 24;

  const instructions = [
    "1. Isi data calon murid mulai baris ke-2 pada sheet 'Data Calon Murid'.",
    "2. Kolom bertanda (*) wajib diisi: Nama Lengkap, NIK (16 digit), No. KK (16 digit), Tempat Lahir, Tanggal Lahir (YYYY-MM-DD), Jenis Kelamin (L/P), Alamat, Nama Ayah, Nama Ibu, dan No. HP/WA.",
    "3. Format NIK, No. KK, NISN, dan No. HP disarankan bertipe teks (awali tanda petik ' jika Excel mengubah ke angka ilmiah).",
    "4. Jenis Kelamin isi 'L' (Laki-laki) atau 'P' (Perempuan). Format tanggal: YYYY-MM-DD (contoh: 2019-05-12).",
    "5. Setelah di-import, Anda menjadi Guru Penanggung Jawab data siswa tersebut dan dapat mengajukan ke Tim Verifikator (atau langsung saat import).",
    "6. Jika Tim Verifikator mengembalikan data karena tidak valid, perbaiki data lalu ajukan ulang.",
  ];
  for (const line of instructions) {
    guideSheet.addRow({ info: line });
  }

  const rawBuffer = await workbook.xlsx.writeBuffer();
  return {
    buffer: Buffer.from(rawBuffer),
    filename: "Template_Input_Murid_EMIS_SPMB.xlsx",
  };
}

/**
 * Mengimpor daftar calon murid format EMIS 4.0 & KK dari template Excel dan menautkan Guru Penanggung Jawab.
 */
export async function importPendaftarFromExcelBuffer(
  buffer: Buffer,
  options: ImportPendaftarOptionsInput,
  actorUserId: string
): Promise<ImportPendaftarSummary> {
  const wave = await findGelombangByIdSimple(options.gelombangId);
  if (!wave) {
    throw new Error("Gelombang pendaftaran yang dipilih tidak ditemukan.");
  }

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(
    buffer as unknown as Parameters<ExcelJS.Workbook["xlsx"]["load"]>[0]
  );

  const sheet =
    workbook.getWorksheet("Data Calon Murid") ?? workbook.worksheets[0];
  if (!sheet) {
    throw new Error("File Excel tidak memiliki sheet yang dapat dibaca.");
  }

  const header1 = getCellText(sheet.getRow(1).getCell(1).value).toLowerCase();
  const header2 = getCellText(sheet.getRow(1).getCell(2).value).toLowerCase();
  if (!header1.includes("nama") || !header2.includes("nik")) {
    throw new Error(
      "Format header Excel tidak sesuai Template Import Murid EMIS 4.0 (kolom A harus Nama Lengkap dan kolom B harus NIK). Silakan unduh ulang template resmi."
    );
  }

  const yearMatch = wave.tahunAjaran.match(/^(\d{4})\//);
  const regYear = yearMatch?.[1] ?? String(new Date().getFullYear());
  const nomorPrefix = `SPMB-${regYear}-`;

  const statusToApply: StatusPendaftaran = options.submitMode;
  const submittedAt =
    statusToApply === "MENUNGGU_VERIFIKASI" ? new Date() : null;

  const summary: ImportPendaftarSummary = {
    totalRows: 0,
    insertedCount: 0,
    skippedCount: 0,
    statusApplied: options.submitMode,
    errors: [],
  };

  const importedNomors: string[] = [];
  const rowCount = sheet.rowCount;

  for (let rowIndex = 2; rowIndex <= rowCount; rowIndex++) {
    const row = sheet.getRow(rowIndex);
    const cellValues = TEMPLATE_COLUMNS.map((_, idx) =>
      getCellText(row.getCell(idx + 1).value)
    );

    if (cellValues.every((val) => val === "")) {
      continue;
    }

    summary.totalRows += 1;

    const valueByKey = new Map<string, string>();
    TEMPLATE_COLUMNS.forEach((col, idx) => {
      valueByKey.set(col.key, cellValues[idx] ?? "");
    });

    const getVal = (key: string): string => valueByKey.get(key) ?? "";
    const namaLengkap = getVal("namaLengkap");
    const nik = getVal("nik");
    const normalizedGender = normalizeGenderInput(getVal("jenisKelamin"));

    const rawCandidate: Record<string, unknown> = {
      gelombangId: wave.id,
      status: statusToApply,
      catatanVerifikasi: "",
      namaLengkap,
      nik,
      nisn: getVal("nisn"),
      noKk: getVal("noKk"),
      noAktaLahir: getVal("noAktaLahir"),
      tempatLahir: getVal("tempatLahir"),
      tanggalLahir: getVal("tanggalLahir"),
      jenisKelamin: normalizedGender || undefined,
        agama: getVal("agama") || "Islam",
        kewarganegaraan: getVal("kewarganegaraan") || "WNI",
        anakKe: getVal("anakKe"),
        jumlahSaudara: getVal("jumlahSaudara"),
        citaCita: getVal("citaCita"),
        hobi: getVal("hobi"),
        tinggalDengan: getVal("tinggalDengan") || "Orang Tua Kandung",
        jarakKeSekolah: getVal("jarakKeSekolah"),
        transportasi: getVal("transportasi"),
        asalSekolah: getVal("asalSekolah"),
        npsnAsal: getVal("npsnAsal"),
        noKip: getVal("noKip"),
        alamat: getVal("alamat"),
        rt: getVal("rt"),
        rw: getVal("rw"),
        desaKelurahan: getVal("desaKelurahan"),
        kecamatan: getVal("kecamatan"),
        kabupaten: getVal("kabupaten"),
        provinsi: getVal("provinsi") || "Jawa Tengah",
        kodePos: getVal("kodePos"),
        namaKepalaKeluarga: getVal("namaKepalaKeluarga"),
        namaAyah: getVal("namaAyah"),
        statusAyah: getVal("statusAyah") || "Masih Hidup",
        nikAyah: getVal("nikAyah"),
        tempatLahirAyah: getVal("tempatLahirAyah"),
        tanggalLahirAyah: getVal("tanggalLahirAyah"),
        pendidikanAyah: getVal("pendidikanAyah"),
        pekerjaanAyah: getVal("pekerjaanAyah"),
        penghasilanAyah: getVal("penghasilanAyah"),
        namaIbu: getVal("namaIbu"),
        statusIbu: getVal("statusIbu") || "Masih Hidup",
        nikIbu: getVal("nikIbu"),
        tempatLahirIbu: getVal("tempatLahirIbu"),
        tanggalLahirIbu: getVal("tanggalLahirIbu"),
        pendidikanIbu: getVal("pendidikanIbu"),
        pekerjaanIbu: getVal("pekerjaanIbu"),
        penghasilanIbu: getVal("penghasilanIbu"),
        namaWali: getVal("namaWali"),
        nikWali: getVal("nikWali"),
        hubunganWali: getVal("hubunganWali"),
        pendidikanWali: getVal("pendidikanWali"),
        pekerjaanWali: getVal("pekerjaanWali"),
        penghasilanWali: getVal("penghasilanWali"),
        noHpWa: getVal("noHpWa"),
        emailOrtu: getVal("emailOrtu"),
      };

    const parsed = adminPendaftarEmisSchema.safeParse(rawCandidate);
    if (!parsed.success) {
      summary.skippedCount += 1;
      summary.errors.push({
        row: rowIndex,
        identifier: namaLengkap || nik || `Baris ${rowIndex}`,
        message: parsed.error.issues[0]?.message ?? "Data EMIS tidak valid.",
      });
      continue;
    }

    const valid = parsed.data;

    try {
      const existingByNik = await findPendaftarByNikExcludeId(valid.nik);
      if (existingByNik) {
        summary.skippedCount += 1;
        summary.errors.push({
          row: rowIndex,
          identifier: valid.namaLengkap,
          message: `NIK ${valid.nik} sudah terdaftar (${existingByNik.nomorPendaftaran}).`,
        });
        continue;
      }

      const createdRecord = await runInTransaction(async (tx) => {
        const { kuota, terisi } = await lockGelombangAndCheckQuota(tx, wave.id);
        if (terisi >= kuota) {
          throw new Error(
            `Kuota ${wave.nama} (${kuota} murid) sudah penuh.`
          );
        }

        const lastNomor = await findLastNomorPendaftaranByPrefix(
          nomorPrefix,
          tx
        );
        let nextSequence = 1;
        if (lastNomor) {
          const digits = Number(lastNomor.split("-")[2]);
          if (Number.isFinite(digits) && digits >= 1) {
            nextSequence = digits + 1;
          }
        }
        const nomorPendaftaran = `${nomorPrefix}${String(nextSequence).padStart(4, "0")}`;

        return createPendaftarByAdminRecord(
          tx,
          {
            gelombangId: wave.id,
            penanggungJawabId: actorUserId,
            submittedAt,
            status: statusToApply,
            catatanVerifikasi: null,
            verifiedById: null,
            verifiedAt: null,
            namaLengkap: valid.namaLengkap,
            nik: valid.nik,
            nisn: nullableStr(valid.nisn),
            noKk: valid.noKk,
            noAktaLahir: nullableStr(valid.noAktaLahir),
            tempatLahir: valid.tempatLahir,
            tanggalLahir: new Date(`${valid.tanggalLahir}T00:00:00.000Z`),
            jenisKelamin: valid.jenisKelamin,
            agama: valid.agama,
            kewarganegaraan: valid.kewarganegaraan,
            anakKe: nullableInt(valid.anakKe),
            jumlahSaudara: nullableInt(valid.jumlahSaudara),
            citaCita: nullableStr(valid.citaCita),
            hobi: nullableStr(valid.hobi),
            tinggalDengan: nullableStr(valid.tinggalDengan),
            jarakKeSekolah: nullableStr(valid.jarakKeSekolah),
            transportasi: nullableStr(valid.transportasi),
            asalSekolah: nullableStr(valid.asalSekolah),
            npsnAsal: nullableStr(valid.npsnAsal),
            noKip: nullableStr(valid.noKip),
            alamat: valid.alamat,
            rt: nullableStr(valid.rt),
            rw: nullableStr(valid.rw),
            desaKelurahan: nullableStr(valid.desaKelurahan),
            kecamatan: nullableStr(valid.kecamatan),
            kabupaten: nullableStr(valid.kabupaten),
            provinsi: nullableStr(valid.provinsi),
            kodePos: nullableStr(valid.kodePos),
            namaKepalaKeluarga: nullableStr(valid.namaKepalaKeluarga),
            namaAyah: valid.namaAyah,
            statusAyah: nullableStr(valid.statusAyah),
            nikAyah: nullableStr(valid.nikAyah),
            tempatLahirAyah: nullableStr(valid.tempatLahirAyah),
            tanggalLahirAyah: nullableDate(valid.tanggalLahirAyah),
            pendidikanAyah: nullableStr(valid.pendidikanAyah),
            pekerjaanAyah: nullableStr(valid.pekerjaanAyah),
            penghasilanAyah: nullableStr(valid.penghasilanAyah),
            namaIbu: valid.namaIbu,
            statusIbu: nullableStr(valid.statusIbu),
            nikIbu: nullableStr(valid.nikIbu),
            tempatLahirIbu: nullableStr(valid.tempatLahirIbu),
            tanggalLahirIbu: nullableDate(valid.tanggalLahirIbu),
            pendidikanIbu: nullableStr(valid.pendidikanIbu),
            pekerjaanIbu: nullableStr(valid.pekerjaanIbu),
            penghasilanIbu: nullableStr(valid.penghasilanIbu),
            namaWali: nullableStr(valid.namaWali),
            nikWali: nullableStr(valid.nikWali),
            hubunganWali: nullableStr(valid.hubunganWali),
            pendidikanWali: nullableStr(valid.pendidikanWali),
            pekerjaanWali: nullableStr(valid.pekerjaanWali),
            penghasilanWali: nullableStr(valid.penghasilanWali),
            noHpWa: normalizeWhatsappNumber(valid.noHpWa),
            emailOrtu: nullableStr(valid.emailOrtu),
            nomorPendaftaran,
            driveFolderId: null,
          },
          []
        );
      });

      summary.insertedCount += 1;
      importedNomors.push(createdRecord.nomorPendaftaran);
    } catch (error: unknown) {
      summary.skippedCount += 1;
      summary.errors.push({
        row: rowIndex,
        identifier: valid.namaLengkap,
        message:
          error instanceof Error
            ? error.message
            : "Gagal menyimpan baris data murid.",
      });
    }
  }

  await runInTransaction(async (tx) => {
    await createAdminPendaftarAuditLog(tx, {
      userId: actorUserId,
      action: "ADMIN_IMPORT_PENDAFTAR_EXCEL",
      targetType: "PENDAFTAR",
      targetId: "IMPORT_PENDAFTAR_EXCEL",
      details: {
        gelombang: `${wave.nama} (${wave.tahunAjaran})`,
        statusApplied: statusToApply,
        totalRows: summary.totalRows,
        insertedCount: summary.insertedCount,
        skippedCount: summary.skippedCount,
        importedNomors: importedNomors.slice(0, 50),
      },
    });
  });

  return summary;
}
