import bcrypt from "bcryptjs";
import ExcelJS from "exceljs";
import type { Role } from "@/generated/prisma/client";
import {
  assignUserRoleForGuru,
  createGuruRecord,
  deleteGuruRecord,
  findActiveRoleOptions,
  findGuruByEmail,
  findGuruById,
  findGuruByIds,
  findGuruByNip,
  findRoleOptionById,
  findUserByEmailForLink,
  insertGuruAuditLog,
  queryGuruTable,
  updateGuruRecord,
  type GuruRowRecord,
  type RoleOptionRecord,
} from "@/features/guru/repository";
import {
  guruFormSchema,
  type AssignGuruRoleInput,
  type GuruFormValues,
  type GuruTableQueryInput,
  type ImportGuruOptionsInput,
  type UpdateGuruValues,
} from "@/features/guru/schema";

export interface GuruListItem {
  id: string;
  nip: string | null;
  namaLengkap: string;
  email: string;
  noHpWa: string | null;
  jabatanSekolah: string | null;
  statusKepegawaian: string | null;
  isActive: boolean;
  createdAt: string;
  account: {
    userId: string;
    role: Role;
    isActive: boolean;
    rolePanitiaId: string | null;
    roleLabel: string;
  } | null;
}

export interface GuruTableResult {
  items: GuruListItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  roleOptions: RoleOptionRecord[];
}

export interface AssignGuruRoleResult {
  assignedCount: number;
  createdAccounts: number;
  updatedAccounts: number;
  roleNama: string;
}

export interface ImportGuruRowError {
  row: number;
  identifier: string;
  message: string;
}

export interface ImportGuruSummary {
  totalRows: number;
  insertedGuru: number;
  updatedGuru: number;
  createdAccounts: number;
  updatedAccounts: number;
  skippedRows: number;
  errors: ImportGuruRowError[];
}

function normalizeOptionalString(val?: string | null): string | null {
  if (!val) {
    return null;
  }
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function serializeGuruItem(record: GuruRowRecord): GuruListItem {
  return {
    id: record.id,
    nip: record.nip,
    namaLengkap: record.namaLengkap,
    email: record.email,
    noHpWa: record.noHpWa,
    jabatanSekolah: record.jabatanSekolah,
    statusKepegawaian: record.statusKepegawaian,
    isActive: record.isActive,
    createdAt: record.createdAt.toISOString(),
    account: record.user
      ? {
          userId: record.user.id,
          role: record.user.role,
          isActive: record.user.isActive,
          rolePanitiaId: record.user.rolePanitiaId,
          roleLabel:
            record.user.role === "SUPERADMIN"
              ? "Superadmin"
              : record.user.rolePanitia?.nama ?? "Panitia",
        }
      : null,
  };
}

export async function getGuruTableData(
  query: GuruTableQueryInput
): Promise<GuruTableResult> {
  const [{ items, totalCount }, roleOptions] = await Promise.all([
    queryGuruTable(query),
    findActiveRoleOptions(),
  ]);

  return {
    items: items.map(serializeGuruItem),
    totalCount,
    page: query.page,
    pageSize: query.pageSize,
    roleOptions,
  };
}

export async function createGuru(
  input: GuruFormValues,
  actorUserId: string
): Promise<GuruListItem> {
  const existingEmail = await findGuruByEmail(input.email);
  if (existingEmail) {
    throw new Error(`Email "${input.email}" sudah terdaftar di Master Guru.`);
  }

  const normalizedNip = normalizeOptionalString(input.nip);
  if (normalizedNip) {
    const existingNip = await findGuruByNip(normalizedNip);
    if (existingNip) {
      throw new Error(`NIP/NUPTK "${normalizedNip}" sudah terdaftar.`);
    }
  }

  const created = await createGuruRecord({
    nip: normalizedNip,
    namaLengkap: input.namaLengkap.trim(),
    email: input.email.toLowerCase().trim(),
    noHpWa: normalizeOptionalString(input.noHpWa),
    jabatanSekolah: normalizeOptionalString(input.jabatanSekolah),
    statusKepegawaian: normalizeOptionalString(input.statusKepegawaian),
    isActive: input.isActive,
  });

  await insertGuruAuditLog({
    userId: actorUserId,
    action: "CREATE_GURU",
    targetId: created.id,
    details: {
      namaLengkap: created.namaLengkap,
      email: created.email,
      nip: created.nip,
    },
  });

  return serializeGuruItem(created);
}

export async function updateGuru(
  input: UpdateGuruValues,
  actorUserId: string
): Promise<GuruListItem> {
  const existing = await findGuruById(input.id);
  if (!existing) {
    throw new Error("Data guru tidak ditemukan.");
  }

  const normalizedEmail = input.email.toLowerCase().trim();
  if (normalizedEmail !== existing.email) {
    const conflictEmail = await findGuruByEmail(normalizedEmail);
    if (conflictEmail && conflictEmail.id !== existing.id) {
      throw new Error(`Email "${normalizedEmail}" sudah digunakan guru lain.`);
    }
  }

  const normalizedNip = normalizeOptionalString(input.nip);
  if (normalizedNip && normalizedNip !== existing.nip) {
    const conflictNip = await findGuruByNip(normalizedNip);
    if (conflictNip && conflictNip.id !== existing.id) {
      throw new Error(`NIP/NUPTK "${normalizedNip}" sudah digunakan guru lain.`);
    }
  }

  const updated = await updateGuruRecord(existing.id, {
    nip: normalizedNip,
    namaLengkap: input.namaLengkap.trim(),
    email: normalizedEmail,
    noHpWa: normalizeOptionalString(input.noHpWa),
    jabatanSekolah: normalizeOptionalString(input.jabatanSekolah),
    statusKepegawaian: normalizeOptionalString(input.statusKepegawaian),
    isActive: input.isActive,
  });

  await insertGuruAuditLog({
    userId: actorUserId,
    action: "UPDATE_GURU",
    targetId: updated.id,
    details: {
      namaLengkap: updated.namaLengkap,
      email: updated.email,
      isActive: updated.isActive,
    },
  });

  return serializeGuruItem(updated);
}

export async function deleteGuru(
  id: string,
  actorUserId: string
): Promise<void> {
  const existing = await findGuruById(id);
  if (!existing) {
    throw new Error("Data guru tidak ditemukan.");
  }

  await deleteGuruRecord(existing.id);

  await insertGuruAuditLog({
    userId: actorUserId,
    action: "DELETE_GURU",
    targetId: existing.id,
    details: {
      namaLengkap: existing.namaLengkap,
      email: existing.email,
    },
  });
}

export async function assignGuruRoleAccounts(
  input: AssignGuruRoleInput,
  actorUserId: string
): Promise<AssignGuruRoleResult> {
  const targetRole = await findRoleOptionById(input.rolePanitiaId);
  if (!targetRole || !targetRole.isActive) {
    throw new Error("Role panitia tidak ditemukan atau sedang nonaktif.");
  }

  const gurus = await findGuruByIds(input.guruIds);
  if (gurus.length === 0) {
    throw new Error("Guru yang dipilih tidak ditemukan.");
  }

  let needsPasswordForNewAccount = false;
  for (const guru of gurus) {
    if (!guru.user) {
      const existingEmailUser = await findUserByEmailForLink(guru.email);
      if (!existingEmailUser) {
        needsPasswordForNewAccount = true;
        break;
      }
    }
  }

  if (
    needsPasswordForNewAccount &&
    (!input.defaultPassword || input.defaultPassword.trim().length < 8)
  ) {
    throw new Error(
      "Password awal minimal 8 karakter wajib diisi untuk guru yang belum memiliki akun login."
    );
  }

  const passwordHash =
    input.defaultPassword && input.defaultPassword.trim().length >= 8
      ? await bcrypt.hash(input.defaultPassword.trim(), 12)
      : undefined;

  let createdAccounts = 0;
  let updatedAccounts = 0;

  for (const guru of gurus) {
    if (guru.user?.role === "SUPERADMIN") {
      continue;
    }

    const existingUserByEmail =
      guru.user ?? (await findUserByEmailForLink(guru.email));

    if (existingUserByEmail?.role === "SUPERADMIN") {
      continue;
    }

    const result = await assignUserRoleForGuru({
      guruId: guru.id,
      userId: existingUserByEmail?.id,
      name: guru.namaLengkap,
      email: guru.email,
      passwordHash,
      rolePanitiaId: targetRole.id,
    });

    if (result === "CREATED") {
      createdAccounts += 1;
    } else {
      updatedAccounts += 1;
    }
  }

  await insertGuruAuditLog({
    userId: actorUserId,
    action: "ASSIGN_GURU_ROLE",
    targetId: targetRole.id,
    details: {
      roleNama: targetRole.nama,
      guruCount: gurus.length,
      createdAccounts,
      updatedAccounts,
    },
  });

  return {
    assignedCount: createdAccounts + updatedAccounts,
    createdAccounts,
    updatedAccounts,
    roleNama: targetRole.nama,
  };
}

function getCellText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) {
    return "";
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value).trim();
  }
  if (typeof value === "object") {
    if ("text" in value && typeof value.text === "string") {
      return value.text.trim();
    }
    if ("richText" in value && Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text).join("").trim();
    }
    if ("result" in value && value.result !== undefined && value.result !== null) {
      return String(value.result).trim();
    }
  }
  return "";
}

/**
 * Menghasilkan buffer file Excel template untuk import Master Data Guru (.xlsx).
 */
export async function generateGuruTemplateWorkbookBuffer(): Promise<{
  buffer: Buffer;
  filename: string;
}> {
  const roles = await findActiveRoleOptions();
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "SPMB MI Bustanul Huda Dawuhan";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Data Guru", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  sheet.columns = [
    { header: "Nama Lengkap *", key: "namaLengkap", width: 32 },
    { header: "Email *", key: "email", width: 34 },
    { header: "NIP / NUPTK / PegID", key: "nip", width: 24 },
    { header: "No. HP / WhatsApp", key: "noHpWa", width: 20 },
    { header: "Jabatan di Madrasah", key: "jabatanSekolah", width: 24 },
    { header: "Status Kepegawaian", key: "statusKepegawaian", width: 20 },
    { header: "Role Panitia (Opsional)", key: "rolePanitia", width: 24 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF059669" },
  };
  headerRow.alignment = { vertical: "middle", horizontal: "left" };
  headerRow.height = 28;

  // Contoh baris pengisian (boleh dihapus atau diganti sebelum import)
  sheet.addRow({
    namaLengkap: "Ahmad Mudzakir, S.Pd.I",
    email: "mudzakir@mibustanulhuda.sch.id",
    nip: "198504122010011012",
    noHpWa: "081234567890",
    jabatanSekolah: "Guru Kelas",
    statusKepegawaian: "GTY",
    rolePanitia: roles[0]?.nama ?? "Panitia 1",
  });
  sheet.addRow({
    namaLengkap: "Siti Khadijah, S.Pd",
    email: "khadijah@mibustanulhuda.sch.id",
    nip: "",
    noHpWa: "085712349999",
    jabatanSekolah: "Staf Tata Usaha",
    statusKepegawaian: "GTT",
    rolePanitia: "",
  });

  // Format kolom NIP & HP sebagai teks agar angka nol di depan tidak hilang
  sheet.getColumn(3).numFmt = "@";
  sheet.getColumn(4).numFmt = "@";

  const guideSheet = workbook.addWorksheet("Panduan & Daftar Role");
  guideSheet.columns = [
    { header: "Aturan Pengisian", key: "aturan", width: 55 },
    { header: "Daftar Role Panitia Aktif", key: "roleNama", width: 28 },
    { header: "Kode Role", key: "roleKode", width: 20 },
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
    "1. Kolom bertanda (*) wajib diisi (Nama Lengkap dan Email).",
    "2. Email harus unik untuk setiap guru dan digunakan untuk login panitia.",
    "3. Hapus atau ganti 2 baris contoh pada sheet 'Data Guru' sebelum upload.",
    "4. Kolom 'Role Panitia (Opsional)' diisi nama role dari daftar di samping jika guru sekaligus dibuatkan akun panitia.",
    "5. Anda dapat menambahkan role baru (misal Panitia 4, Koordinator, dll.) melalui menu Role & Akun Panitia terlebih dahulu.",
  ];

  const maxRows = Math.max(instructions.length, roles.length);
  for (let i = 0; i < maxRows; i++) {
    guideSheet.addRow({
      aturan: instructions[i] ?? "",
      roleNama: roles[i]?.nama ?? "",
      roleKode: roles[i]?.kode ?? "",
    });
  }

  const rawBuffer = await workbook.xlsx.writeBuffer();
  return {
    buffer: Buffer.from(rawBuffer),
    filename: "Template_Master_Guru_SPMB.xlsx",
  };
}

/**
 * Mengimpor data Master Guru dari file Excel (.xlsx) berbasis template resmi.
 */
export async function importGuruFromExcelBuffer(
  buffer: Buffer,
  options: ImportGuruOptionsInput,
  actorUserId: string
): Promise<ImportGuruSummary> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as Parameters<ExcelJS.Workbook["xlsx"]["load"]>[0]);

  const sheet =
    workbook.getWorksheet("Data Guru") ?? workbook.worksheets[0];

  if (!sheet) {
    throw new Error("File Excel tidak memiliki sheet yang dapat dibaca.");
  }

  const activeRoles = await findActiveRoleOptions();
  const roleLookup = new Map<string, RoleOptionRecord>();
  for (const roleItem of activeRoles) {
    roleLookup.set(roleItem.nama.toLowerCase(), roleItem);
    roleLookup.set(roleItem.kode.toLowerCase(), roleItem);
  }

  const passwordHash =
    options.autoCreateAccount &&
    options.defaultPassword &&
    options.defaultPassword.trim().length >= 8
      ? await bcrypt.hash(options.defaultPassword.trim(), 12)
      : undefined;

  const summary: ImportGuruSummary = {
    totalRows: 0,
    insertedGuru: 0,
    updatedGuru: 0,
    createdAccounts: 0,
    updatedAccounts: 0,
    skippedRows: 0,
    errors: [],
  };

  const rowCount = sheet.rowCount;
  for (let rowIndex = 2; rowIndex <= rowCount; rowIndex++) {
    const row = sheet.getRow(rowIndex);
    const namaLengkap = getCellText(row.getCell(1).value);
    const emailRaw = getCellText(row.getCell(2).value);
    const nip = getCellText(row.getCell(3).value);
    const noHpWa = getCellText(row.getCell(4).value);
    const jabatanSekolah = getCellText(row.getCell(5).value);
    const statusKepegawaian = getCellText(row.getCell(6).value);
    const rolePanitiaInput = getCellText(row.getCell(7).value);

    // Lewati baris yang benar-benar kosong
    if (
      !namaLengkap &&
      !emailRaw &&
      !nip &&
      !noHpWa &&
      !jabatanSekolah &&
      !statusKepegawaian &&
      !rolePanitiaInput
    ) {
      continue;
    }

    summary.totalRows += 1;

    const parsed = guruFormSchema.safeParse({
      namaLengkap,
      email: emailRaw,
      nip,
      noHpWa,
      jabatanSekolah,
      statusKepegawaian,
      isActive: true,
    });

    if (!parsed.success) {
      summary.skippedRows += 1;
      summary.errors.push({
        row: rowIndex,
        identifier: emailRaw || namaLengkap || `Baris ${rowIndex}`,
        message: parsed.error.issues[0]?.message ?? "Format data tidak valid.",
      });
      continue;
    }

    const validData = parsed.data;
    const normalizedNip = normalizeOptionalString(validData.nip);

    try {
      const existingByEmail = await findGuruByEmail(validData.email);
      if (normalizedNip) {
        const existingByNip = await findGuruByNip(normalizedNip);
        if (
          existingByNip &&
          (!existingByEmail || existingByNip.id !== existingByEmail.id)
        ) {
          summary.skippedRows += 1;
          summary.errors.push({
            row: rowIndex,
            identifier: validData.email,
            message: `NIP/NUPTK "${normalizedNip}" sudah dimiliki guru lain.`,
          });
          continue;
        }
      }

      let savedGuru: GuruRowRecord;
      if (existingByEmail) {
        savedGuru = await updateGuruRecord(existingByEmail.id, {
          nip: normalizedNip ?? existingByEmail.nip,
          namaLengkap: validData.namaLengkap,
          email: validData.email,
          noHpWa:
            normalizeOptionalString(validData.noHpWa) ?? existingByEmail.noHpWa,
          jabatanSekolah:
            normalizeOptionalString(validData.jabatanSekolah) ??
            existingByEmail.jabatanSekolah,
          statusKepegawaian:
            normalizeOptionalString(validData.statusKepegawaian) ??
            existingByEmail.statusKepegawaian,
          isActive: true,
        });
        summary.updatedGuru += 1;
      } else {
        savedGuru = await createGuruRecord({
          nip: normalizedNip,
          namaLengkap: validData.namaLengkap,
          email: validData.email,
          noHpWa: normalizeOptionalString(validData.noHpWa),
          jabatanSekolah: normalizeOptionalString(validData.jabatanSekolah),
          statusKepegawaian: normalizeOptionalString(
            validData.statusKepegawaian
          ),
          isActive: true,
        });
        summary.insertedGuru += 1;
      }

      if (options.autoCreateAccount && rolePanitiaInput) {
        const matchedRole = roleLookup.get(rolePanitiaInput.toLowerCase());
        if (!matchedRole) {
          summary.errors.push({
            row: rowIndex,
            identifier: validData.email,
            message: `Data guru tersimpan, tetapi role "${rolePanitiaInput}" tidak ditemukan.`,
          });
          continue;
        }

        const existingUser =
          savedGuru.user ?? (await findUserByEmailForLink(savedGuru.email));

        if (existingUser?.role === "SUPERADMIN") {
          continue;
        }

        if (!existingUser && !passwordHash) {
          summary.errors.push({
            row: rowIndex,
            identifier: validData.email,
            message:
              "Data guru tersimpan, tetapi Password Awal Default (min. 8 karakter) wajib diisi untuk membuat akun panitia baru.",
          });
          continue;
        }

        const accountOutcome = await assignUserRoleForGuru({
          guruId: savedGuru.id,
          userId: existingUser?.id,
          name: savedGuru.namaLengkap,
          email: savedGuru.email,
          passwordHash,
          rolePanitiaId: matchedRole.id,
        });

        if (accountOutcome === "CREATED") {
          summary.createdAccounts += 1;
        } else {
          summary.updatedAccounts += 1;
        }
      }
    } catch (error: unknown) {
      summary.skippedRows += 1;
      summary.errors.push({
        row: rowIndex,
        identifier: validData.email,
        message:
          error instanceof Error
            ? error.message
            : "Gagal menyimpan baris data guru.",
      });
    }
  }

  await insertGuruAuditLog({
    userId: actorUserId,
    action: "IMPORT_GURU_EXCEL",
    targetId: "MASTER_GURU_IMPORT",
    details: {
      totalRows: summary.totalRows,
      insertedGuru: summary.insertedGuru,
      updatedGuru: summary.updatedGuru,
      createdAccounts: summary.createdAccounts,
      updatedAccounts: summary.updatedAccounts,
      skippedRows: summary.skippedRows,
    },
  });

  return summary;
}
