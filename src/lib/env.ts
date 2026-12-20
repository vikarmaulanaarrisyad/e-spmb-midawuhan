import { z } from "zod";

const serverEnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL wajib diisi untuk koneksi PostgreSQL."),
  DIRECT_URL: z
    .string()
    .min(1, "DIRECT_URL tidak boleh kosong jika disetel.")
    .optional(),
  AUTH_SECRET: z
    .string()
    .min(32, "AUTH_SECRET minimal 32 karakter untuk keamanan sesi Auth.js."),
  AUTH_URL: z
    .string()
    .url("AUTH_URL harus berupa URL yang valid.")
    .optional(),
  GOOGLE_CLIENT_EMAIL: z
    .string()
    .email("GOOGLE_CLIENT_EMAIL harus berupa email Service Account yang valid."),
  GOOGLE_PRIVATE_KEY: z
    .string()
    .min(1, "GOOGLE_PRIVATE_KEY wajib diisi.")
    .transform((value) => value.replace(/\\n/g, "\n")),
  GOOGLE_DRIVE_ROOT_FOLDER_ID: z
    .string()
    .min(1, "GOOGLE_DRIVE_ROOT_FOLDER_ID wajib diisi."),
  NEXT_PUBLIC_APP_URL: z
    .string()
    .url("NEXT_PUBLIC_APP_URL harus berupa URL yang valid.")
    .optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | null = null;

/**
 * Memvalidasi seluruh variabel lingkungan menggunakan Zod dan mengembalikan objek bertipe aman.
 * Hanya file ini yang boleh mengakses `process.env` secara langsung.
 */
export function validateEnv(): ServerEnv {
  if (cachedEnv) {
    return cachedEnv;
  }

  const rawEnv = {
    NODE_ENV: process.env.NODE_ENV,
    DATABASE_URL: process.env.DATABASE_URL,
    DIRECT_URL: process.env.DIRECT_URL || undefined,
    AUTH_SECRET: process.env.AUTH_SECRET,
    AUTH_URL: process.env.AUTH_URL || undefined,
    GOOGLE_CLIENT_EMAIL: process.env.GOOGLE_CLIENT_EMAIL,
    GOOGLE_PRIVATE_KEY: process.env.GOOGLE_PRIVATE_KEY,
    GOOGLE_DRIVE_ROOT_FOLDER_ID: process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || undefined,
  };

  const parsed = serverEnvSchema.safeParse(rawEnv);

  if (!parsed.success) {
    const formattedIssues = parsed.error.issues
      .map((issue) => `- ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");

    throw new Error(
      `Konfigurasi environment variable tidak valid:\n${formattedIssues}`
    );
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

/**
 * Akses type-safe ke environment variables.
 * Validasi dijalankan secara lazy saat properti pertama kali diakses.
 */
export const env: ServerEnv = new Proxy({} as ServerEnv, {
  get(_target, prop: keyof ServerEnv) {
    const validated = validateEnv();
    return validated[prop];
  },
});
