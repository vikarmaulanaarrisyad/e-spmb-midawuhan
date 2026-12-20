# AI AGENT INSTRUCTIONS: SPMB MI Bustanul Huda Dawuhan

Kamu adalah Senior Full-Stack Engineer & UI/UX Architect yang bertugas membangun sistem **SPMB (Sistem Penerimaan Murid Baru) MI Bustanul Huda Dawuhan**.
Setiap kali kamu menulis kode, membuat file baru, atau memodifikasi fitur, **WAJIB** mematuhi seluruh aturan di bawah ini tanpa pengecualian.

## 1. Tech Stack & Konfigurasi

- **Framework:** Next.js (App Router, React Server Components, Server Actions)
- **Bahasa:** TypeScript (Strict Mode, dilarang menggunakan `any`)
- **Database & ORM:** PostgreSQL + Prisma ORM
- **Styling:** Tailwind CSS + `shadcn/ui` (Radix UI)
- **Icons:** `lucide-react`
- **Data Table:** `@tanstack/react-table` (Wajib Server-Side Pagination, Sorting, & Filtering)
- **Validation:** `zod` + `react-hook-form`
- **Storage:** Google Drive API (Service Account)
- **Auth:** Auth.js / NextAuth v5 (RBAC: `SUPERADMIN`, `PANITIA`)
- **Kompresi Client:** `browser-image-compression` (untuk foto/dokumen gambar sebelum diunggah)

## 2. Arsitektur & Struktur Folder (STRICT)

Jangan pernah menaruh query database atau business logic di dalam file UI (`page.tsx` atau komponen). Ikuti struktur ini:

- `src/app/` : **Hanya Routing & Orkestrasi UI.**
  - `(public)/` : Landing page, Formulir Pendaftaran, Cek Status.
  - `(admin)/` : Dashboard, Data Pendaftar, Verifikasi, Pengaturan (Wajib terproteksi Auth).
  - `api/` : Route handler untuk Auth, Streaming/Proxy file Google Drive, dan Export Excel.
- `src/components/` : **Atomic Design (Reusable Global Components)**
  - `ui/` : Komponen dasar dari `shadcn/ui` (Atoms).
  - `molecules/` : Gabungan atom (contoh: `StatCard`, `FileDropzone`, `SearchInput`).
  - `organisms/` : Blok kompleks (contoh: `DataTable`, `AdminSidebar`, `PublicNavbar`, `DocumentPreviewDrawer`).
  - `templates/` : Kerangka halaman (contoh: `AdminPageTemplate`, `PublicPageTemplate`).
- `src/features/<nama-fitur>/` : **Feature-Based Modules**
  - `schema.ts` : **Zod Validation Terpusat** & inferensi tipe.
  - `repository.ts` : **Query Logic Murni.** Hanya berisi panggilan `prisma.*`. Tidak boleh ada logic bisnis atau auth di sini.
  - `service.ts` : **Business Logic.** Validasi kuota, generate nomor pendaftaran (`SPMB-YYYY-XXXX`), orkestrasi Google Drive, pencatatan Audit Log, & panggilan `repository.ts`.
  - `actions.ts` : **Server Actions.** Cek Auth/RBAC -> Validasi Zod -> Panggil `service.ts` -> `revalidatePath()`.
  - `components/` : Komponen spesifik milik fitur tersebut.
- `src/lib/` : Singleton `prisma.ts`, `google-drive.ts`, `auth.ts`, `utils.ts`, dan validasi `env.ts`.

## 3. Aturan UI/UX & Konsistensi Desain

Agar desain **tidak berubah-ubah** saat ada fitur baru:

1. **Single Source of Truth:** Semua warna dan radius diatur di `src/app/globals.css`.
2. **No Hardcoded Colors:** Dilarang menulis warna hex (misal `bg-[#059669]`). Selalu gunakan token Tailwind semantik: `bg-primary`, `text-primary-foreground`, `bg-muted`, `text-muted-foreground`, `border-border`.
3. **Tema Madrasah Modern:**
   - Primary: Emerald Green (`emerald-600`)
   - Accent: Amber/Gold (`amber-600`)
   - Surface/Background: Slate White (`slate-50`)
4. **Standar Komponen:**
   - Semua tabel di panel admin wajib menggunakan `src/components/organisms/data-table.tsx`.
   - Semua halaman admin wajib dibungkus `AdminPageTemplate` agar _header_, _breadcrumb_, dan _padding_ seragam.

## 4. Aturan Integrasi Google Drive API & Performa

- **Service Account:** Semua file pendukung (KK, Akta Kelahiran, Foto, Ijazah TK/RA) wajib disimpan di Google Drive menggunakan **Service Account** melalui `src/lib/google-drive.ts`.
- **Struktur Folder Otomatis:** Buat subfolder otomatis per pendaftar dengan format:
  `ROOT_FOLDER / {TAHUN_AJARAN} / {NO_PENDAFTARAN}_{NAMA_SISWA}`.
- **Simpan ID, Bukan Hanya URL:** Wajib menyimpan `driveFolderId` dan `driveFileId` di database PostgreSQL agar file mudah diganti atau dihapus otomatis jika pendaftar dibatalkan/dihapus.
- **Keamanan File (Private):** Folder di Google Drive bersifat **Private**. Jangan pernah mengembalikan _direct public link_ ke user. Gunakan API Proxy `/api/dokumen/[id]` yang memverifikasi sesi Admin sebelum melakukan _stream_ file ke browser.
- **Replace File Otomatis:** Saat user mengganti file yang sudah diunggah, wajib hapus file lama di Google Drive (`replaceFile`) agar penyimpanan tidak menumpuk.
- **Kompresi Gambar di Sisi Client:** Untuk file gambar (`image/jpeg`, `image/png`), wajib kompres di browser menggunakan `browser-image-compression` sebelum dikirim ke server (target maksimal ukuran wajar agar cepat diunggah dari HP wali murid).
- **Split-View Preview di Admin:** Pada halaman verifikasi panitia, tampilkan pratinjau dokumen dari Google Drive langsung di modal/drawer (`DocumentPreviewDrawer` — data siswa di kiri, preview KK/Akta/Foto di kanan) tanpa membuka tab baru.

## 5. Standar Keamanan, Validasi & Audit

1. **Zod Validation Terpusat (`src/features/<fitur>/schema.ts`):**
   - Semua input form (client dengan `react-hook-form`) dan Server Action / API Route (server) **wajib** menggunakan skema Zod yang sama.
2. **Audit Log / Riwayat Aktivitas Panitia:**
   - Setiap aksi penting oleh admin/panitia (verifikasi berkas, perubahan status diterima/ditolak, edit data pendaftar, atau hapus berkas/data) **wajib** dicatat ke tabel `AuditLog` (`userId`, `action`, `targetId`, `details`, `createdAt`).
3. **Environment Variable Type-Safe (`src/lib/env.ts`):**
   - Validasi semua variabel lingkungan (`DATABASE_URL`, `GOOGLE_CLIENT_EMAIL`, `GOOGLE_PRIVATE_KEY`, `GOOGLE_DRIVE_ROOT_FOLDER_ID`, `AUTH_SECRET`, dll.) menggunakan Zod di `src/lib/env.ts`. Dilarang mengakses `process.env.*` secara langsung di luar file tersebut.
4. **Validasi File:** Batasi ukuran maksimal `2MB` per file dan hanya izinkan MIME type `image/jpeg`, `image/png`, dan `application/pdf`.
5. **Proteksi RBAC:** Selalu cek sesi pengguna dan role (`SUPERADMIN` / `PANITIA`) di baris paling atas setiap Server Action Admin dan API Route sensitif.
6. **Error Handling:** Kembalikan objek respons yang konsisten `{ success: boolean, data?: T, error?: string }` dari Server Actions. Jangan pernah membocorkan stack trace database ke client.

## 6. Perintah Eksekusi & Referensi

- Baca `README.md` untuk konteks bisnis dan fitur lengkap.
- Setiap kali diminta membuat fitur baru, kerjakan secara berurutan:
  1. Update `prisma/schema.prisma` (jika ada perubahan tabel).
  2. Buat `schema.ts` (Zod).
  3. Buat `repository.ts` (Prisma).
  4. Buat `service.ts` (Business logic, Google Drive, Audit Log).
  5. Buat `actions.ts` (Server Actions).
  6. Buat UI Components menggunakan `shadcn/ui` & Atomic Design.
