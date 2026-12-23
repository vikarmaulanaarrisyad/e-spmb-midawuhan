import { Prisma, type StatusSosialisasi } from "@/generated/prisma/client";
import {
  bulkUpdateStatusSosialisasiWithAudit,
  createSosialisasiWithAudit,
  deleteSosialisasiWithAudit,
  findActiveGuruOptionsForSosialisasi,
  findLastNomorSuratForYear,
  findSosialisasiById,
  findSosialisasiByNomorSurat,
  findSosialisasiSummary,
  querySosialisasiTable,
  updateSosialisasiWithAudit,
  type SosialisasiGuruOptionRecord,
  type SosialisasiSummaryDbData,
  type TargetSosialisasiDbRecord,
} from "@/features/sosialisasi/repository";
import type {
  BulkStatusSosialisasiInput,
  SosialisasiFilterQueryInput,
  SosialisasiFormValues,
  UpdateSosialisasiValues,
} from "@/features/sosialisasi/schema";

export interface SosialisasiPetugasItem {
  id: string;
  guruId: string;
  nip: string | null;
  namaLengkap: string;
  jabatanSekolah: string | null;
  noHpWa: string | null;
  peran: string;
}

export interface SosialisasiItem {
  id: string;
  nomorSurat: string;
  namaTkRa: string;
  npsn: string | null;
  alamat: string;
  namaKepalaTk: string | null;
  noHpKontak: string | null;
  tanggalKunjungan: string | null;
  waktuKunjungan: string | null;
  tempat: string | null;
  timPelaksana: string | null;
  petugas: SosialisasiPetugasItem[];
  perihal: string;
  isiTambahan: string | null;
  jumlahSiswaTk: number | null;
  status: StatusSosialisasi;
  catatanHasil: string | null;
  createdAt: string;
  whatsappUrl: string | null;
}

export interface SosialisasiTableResult {
  items: SosialisasiItem[];
  totalCount: number;
  summary: SosialisasiSummaryDbData;
  guruOptions: SosialisasiGuruOptionRecord[];
}

function nullableStr(value: string | undefined): string | null {
  const trimmed = (value ?? "").trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeWaPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith("62")) {
    return digits;
  }
  return `62${digits}`;
}

function formatPetugasLabel(record: TargetSosialisasiDbRecord): string {
  if (record.petugas.length > 0) {
    return record.petugas.map((p) => p.guru.namaLengkap).join(", ");
  }
  return record.timPelaksana || "Panitia SPMB MI Bustanul Huda Dawuhan";
}

function buildWhatsappSosialisasiUrl(
  record: TargetSosialisasiDbRecord
): string | null {
  if (!record.noHpKontak || record.noHpKontak.trim().length < 8) {
    return null;
  }

  const phone = normalizeWaPhone(record.noHpKontak);
  const tglStr = record.tanggalKunjungan
    ? new Intl.DateTimeFormat("id-ID", {
        weekday: "long",
        day: "2-digit",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(record.tanggalKunjungan)
    : "sesuai jadwal yang disepakati";

  const lines = [
    `Assalamu'alaikum Warahmatullahi Wabarakatuh.`,
    `Yth. ${
      record.namaKepalaTk
        ? `Bapak/Ibu ${record.namaKepalaTk} (Kepala ${record.namaTkRa})`
        : `Kepala ${record.namaTkRa}`
    },`,
    ``,
    `Kami dari *Panitia SPMB MI Bustanul Huda Dawuhan* bermaksud menyampaikan *${record.perihal}* (No. Surat: ${record.nomorSurat}).`,
    `• Rencana Kunjungan: *${tglStr}*${
      record.waktuKunjungan ? ` (${record.waktuKunjungan})` : ""
    }`,
    `• Petugas Ditunjuk: ${formatPetugasLabel(record)}`,
    ``,
    `Besar harapan kami kegiatan silaturahmi dan sosialisasi ini dapat berjalan lancar. Atas perhatian dan izin Bapak/Ibu kami ucapkan jazakumullahu khairan katsiran.`,
  ];

  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join("\n"))}`;
}

function serializeSosialisasi(
  record: TargetSosialisasiDbRecord
): SosialisasiItem {
  return {
    id: record.id,
    nomorSurat: record.nomorSurat,
    namaTkRa: record.namaTkRa,
    npsn: record.npsn,
    alamat: record.alamat,
    namaKepalaTk: record.namaKepalaTk,
    noHpKontak: record.noHpKontak,
    tanggalKunjungan: record.tanggalKunjungan
      ? record.tanggalKunjungan.toISOString().slice(0, 10)
      : null,
    waktuKunjungan: record.waktuKunjungan,
    tempat: record.tempat,
    timPelaksana: record.timPelaksana,
    petugas: record.petugas.map((p) => ({
      id: p.id,
      guruId: p.guru.id,
      nip: p.guru.nip,
      namaLengkap: p.guru.namaLengkap,
      jabatanSekolah: p.guru.jabatanSekolah,
      noHpWa: p.guru.noHpWa,
      peran: p.peran,
    })),
    perihal: record.perihal,
    isiTambahan: record.isiTambahan,
    jumlahSiswaTk: record.jumlahSiswaTk,
    status: record.status,
    catatanHasil: record.catatanHasil,
    createdAt: record.createdAt.toISOString(),
    whatsappUrl: buildWhatsappSosialisasiUrl(record),
  };
}

async function generateNextNomorSurat(): Promise<string> {
  const year = new Date().getUTCFullYear();
  const suffix = `/SPMB-SOS/MI-BH/${year}`;
  const existingNumbers = await findLastNomorSuratForYear(suffix);
  let maxSeq = 0;
  for (const num of existingNumbers) {
    const seqPart = Number(num.split("/")[0]);
    if (Number.isInteger(seqPart) && seqPart > maxSeq) {
      maxSeq = seqPart;
    }
  }
  return `${String(maxSeq + 1).padStart(3, "0")}${suffix}`;
}

export async function getSosialisasiTableData(
  query: SosialisasiFilterQueryInput
): Promise<SosialisasiTableResult> {
  const [{ rows, totalCount }, summary, guruOptions] = await Promise.all([
    querySosialisasiTable(query),
    findSosialisasiSummary(),
    findActiveGuruOptionsForSosialisasi(),
  ]);

  return {
    items: rows.map(serializeSosialisasi),
    totalCount,
    summary,
    guruOptions,
  };
}

function deduplicateAssignments(
  raw: Array<{ guruId: string; peran: string }>
): Array<{ guruId: string; peran: string }> {
  const seen = new Map<string, string>();
  for (const item of raw) {
    if (!seen.has(item.guruId)) {
      seen.set(item.guruId, item.peran.trim() || "Petugas Sosialisasi");
    }
  }
  return Array.from(seen.entries()).map(([guruId, peran]) => ({
    guruId,
    peran,
  }));
}

async function resolvePetugasAndSummary(
  explicitText: string | undefined,
  assignments: Array<{ guruId: string; peran: string }>,
  previousJoinedNames?: string | null
): Promise<string | null> {
  const activeGurus = await findActiveGuruOptionsForSosialisasi();
  const guruMap = new Map(activeGurus.map((g) => [g.id, g.namaLengkap]));

  for (const item of assignments) {
    if (!guruMap.has(item.guruId)) {
      throw new Error(
        "Salah satu petugas guru yang dipilih tidak ditemukan atau nonaktif."
      );
    }
  }

  const trimmed = nullableStr(explicitText);
  if (assignments.length === 0) {
    return trimmed;
  }

  const newNames = assignments
    .map((a) => guruMap.get(a.guruId))
    .filter((name): name is string => Boolean(name))
    .join(", ");

  if (!trimmed || (previousJoinedNames && trimmed === previousJoinedNames)) {
    return newNames.length > 0 ? newNames : null;
  }

  return trimmed;
}

function isUniqueNomorConstraintError(error: unknown): boolean {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  ) {
    return true;
  }
  return false;
}

export async function createTargetSosialisasi(
  input: SosialisasiFormValues,
  actorUserId: string
): Promise<SosialisasiItem> {
  const manualNomor = nullableStr(input.nomorSurat);
  const parsedTanggal = nullableStr(input.tanggalKunjungan)
    ? new Date(`${input.tanggalKunjungan!.trim()}T00:00:00.000Z`)
    : null;

  const assignments = deduplicateAssignments(input.petugasAssignments);
  const timPelaksanaSummary = await resolvePetugasAndSummary(
    input.timPelaksana,
    assignments
  );

  const baseData = {
    namaTkRa: input.namaTkRa.trim(),
    npsn: nullableStr(input.npsn),
    alamat: input.alamat.trim(),
    namaKepalaTk: nullableStr(input.namaKepalaTk),
    noHpKontak: nullableStr(input.noHpKontak),
    tanggalKunjungan: parsedTanggal,
    waktuKunjungan: nullableStr(input.waktuKunjungan),
    tempat: nullableStr(input.tempat),
    timPelaksana: timPelaksanaSummary,
    perihal: input.perihal.trim(),
    isiTambahan: nullableStr(input.isiTambahan),
    jumlahSiswaTk:
      input.jumlahSiswaTk.trim().length > 0
        ? Number(input.jumlahSiswaTk)
        : null,
    status: input.status,
    catatanHasil: nullableStr(input.catatanHasil),
  };

  if (manualNomor) {
    const conflict = await findSosialisasiByNomorSurat(manualNomor);
    if (conflict) {
      throw new Error(
        `Nomor surat ${manualNomor} sudah dipakai untuk ${conflict.namaTkRa}.`
      );
    }
    const created = await createSosialisasiWithAudit({
      data: { ...baseData, nomorSurat: manualNomor },
      petugasAssignments: assignments,
      actorUserId,
    });
    return serializeSosialisasi(created);
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    const nomorSurat = await generateNextNomorSurat();
    try {
      const created = await createSosialisasiWithAudit({
        data: { ...baseData, nomorSurat },
        petugasAssignments: assignments,
        actorUserId,
      });
      return serializeSosialisasi(created);
    } catch (error) {
      if (isUniqueNomorConstraintError(error) && attempt < 2) {
        continue;
      }
      throw error;
    }
  }

  throw new Error("Gagal menghasilkan nomor surat unik. Silakan coba lagi.");
}

export async function updateTargetSosialisasi(
  input: UpdateSosialisasiValues,
  actorUserId: string
): Promise<SosialisasiItem> {
  const existing = await findSosialisasiById(input.id);
  if (!existing) {
    throw new Error("Data target TK/RA sosialisasi tidak ditemukan.");
  }

  const nomorSurat = nullableStr(input.nomorSurat) ?? existing.nomorSurat;
  const conflict = await findSosialisasiByNomorSurat(nomorSurat, existing.id);
  if (conflict) {
    throw new Error(
      `Nomor surat ${nomorSurat} sudah dipakai untuk ${conflict.namaTkRa}.`
    );
  }

  const parsedTanggal = nullableStr(input.tanggalKunjungan)
    ? new Date(`${input.tanggalKunjungan!.trim()}T00:00:00.000Z`)
    : null;

  const previousJoinedNames =
    existing.petugas.length > 0
      ? existing.petugas.map((p) => p.guru.namaLengkap).join(", ")
      : null;

  const assignments = deduplicateAssignments(input.petugasAssignments);
  const timPelaksanaSummary = await resolvePetugasAndSummary(
    input.timPelaksana,
    assignments,
    previousJoinedNames
  );

  const updated = await updateSosialisasiWithAudit({
    id: existing.id,
    previousStatus: existing.status,
    data: {
      nomorSurat,
      namaTkRa: input.namaTkRa.trim(),
      npsn: nullableStr(input.npsn),
      alamat: input.alamat.trim(),
      namaKepalaTk: nullableStr(input.namaKepalaTk),
      noHpKontak: nullableStr(input.noHpKontak),
      tanggalKunjungan: parsedTanggal,
      waktuKunjungan: nullableStr(input.waktuKunjungan),
      tempat: nullableStr(input.tempat),
      timPelaksana: timPelaksanaSummary,
      perihal: input.perihal.trim(),
      isiTambahan: nullableStr(input.isiTambahan),
      jumlahSiswaTk:
        input.jumlahSiswaTk.trim().length > 0
          ? Number(input.jumlahSiswaTk)
          : null,
      status: input.status,
      catatanHasil: nullableStr(input.catatanHasil),
    },
    petugasAssignments: assignments,
    actorUserId,
  });

  return serializeSosialisasi(updated);
}

export async function bulkUpdateStatusSosialisasi(
  input: BulkStatusSosialisasiInput,
  actorUserId: string
): Promise<{ updatedCount: number }> {
  const updatedCount = await bulkUpdateStatusSosialisasiWithAudit({
    ids: input.ids,
    status: input.status,
    actorUserId,
  });
  return { updatedCount };
}

export async function deleteTargetSosialisasi(
  id: string,
  actorUserId: string
): Promise<void> {
  const existing = await findSosialisasiById(id);
  if (!existing) {
    throw new Error("Data target TK/RA sosialisasi tidak ditemukan.");
  }

  await deleteSosialisasiWithAudit({
    id: existing.id,
    nomorSurat: existing.nomorSurat,
    namaTkRa: existing.namaTkRa,
    actorUserId,
  });
}
