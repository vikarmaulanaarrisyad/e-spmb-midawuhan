import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpenCheck,
  CalendarCheck2,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileCheck2,
  FilePenLine,
  GraduationCap,
  HeartHandshake,
  HelpCircle,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
} from "lucide-react";
import { getPublicRegistrationWaveInfo } from "@/features/pendaftaran/service";
import { PublicNavbar } from "@/components/organisms/public-navbar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

const KEUNGGULAN_MADRASAH = [
  {
    icon: BookOpenCheck,
    title: "Pembiasaan Ibadah & Tahfidz",
    description:
      "Pembiasaan sholat dhuha, sholat berjamaah, baca tulis Al-Qur'an, dan hafalan surat-surat pendek sejak kelas awal.",
  },
  {
    icon: Award,
    title: "Kurikulum Terpadu Kemenag",
    description:
      "Perpaduan seimbang antara pendalaman ilmu agama Islam dan penguatan literasi, numerasi, serta sains dasar.",
  },
  {
    icon: HeartHandshake,
    title: "Lingkungan Ramah Anak",
    description:
      "Suasana belajar aman, penuh perhatian, dan pembinaan akhlakul karimah oleh dewan guru berpengalaman.",
  },
  {
    icon: Sparkles,
    title: "Ekstrakurikuler & Bakat",
    description:
      "Pengembangan minat melalui Pramuka, seni islami, olahraga, dan bimbingan kompetensi akademik maupun keagamaan.",
  },
] as const;

const ALUR_PENDAFTARAN = [
  {
    step: "01",
    icon: FilePenLine,
    title: "Isi Formulir Online",
    description:
      "Lengkapi biodata calon murid dan data orang tua/wali langsung dari HP atau laptop.",
  },
  {
    step: "02",
    icon: Smartphone,
    title: "Unggah Berkas",
    description:
      "Foto atau scan KK, Akta Kelahiran, dan Pas Foto. Foto kamera HP dikompres otomatis.",
  },
  {
    step: "03",
    icon: FileCheck2,
    title: "Verifikasi Panitia",
    description:
      "Panitia memeriksa kelengkapan berkas dan menginformasikan status melalui portal maupun WA.",
  },
  {
    step: "04",
    icon: ClipboardCheck,
    title: "Cetak Bukti & Daftar Ulang",
    description:
      "Pantau hasil penerimaan di menu Cek Status, cetak bukti pendaftaran, dan lakukan daftar ulang.",
  },
] as const;

const PERSYARATAN_CALON = [
  "Berusia minimal 6 tahun pada bulan Juli tahun pelajaran berjalan (atau sesuai ketentuan madrasah).",
  "Scan / foto Kartu Keluarga (KK) asli yang terbaca jelas.",
  "Scan / foto Akta Kelahiran calon murid.",
  "Pas Foto calon murid terbaru latar merah atau biru.",
  "Ijazah / Surat Keterangan Lulus TK/RA (opsional jika sudah diterbitkan).",
  "Format dokumen JPG, PNG, atau PDF dengan ukuran maksimal 2 MB per file.",
] as const;

const FAQ_LIST = [
  {
    question: "Apakah pendaftaran harus datang langsung ke madrasah?",
    answer:
      "Tidak wajib. Seluruh proses pengisian formulir dan unggah berkas dapat dilakukan secara online dari rumah. Berkas fisik asli cukup dibawa saat daftar ulang setelah dinyatakan diterima.",
  },
  {
    question: "Bagaimana jika foto berkas dari kamera HP ukurannya besar?",
    answer:
      "Sistem dilengkapi kompresi gambar otomatis di browser sehingga foto dari HP akan diperkecil secara otomatis tanpa mengurangi keterbacaan teks sebelum dikirim.",
  },
  {
    question: "Bagaimana cara memantau status penerimaan anak saya?",
    answer:
      "Gunakan menu Cek Status dengan memasukkan Nomor Pendaftaran (SPMB-YYYY-XXXX) beserta NIK atau Tanggal Lahir calon murid untuk menjaga privasi data.",
  },
  {
    question: "Bagaimana jika ada kendala saat mengisi formulir?",
    answer:
      "Anda dapat menghubungi Panitia SPMB langsung melalui tombol WhatsApp yang tersedia di halaman ini atau datang ke sekretariat madrasah pada jam kerja.",
  },
] as const;

function formatDateId(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

async function HeroWaveStatusCard() {
  const waveInfo = await getPublicRegistrationWaveInfo();

  if (!waveInfo.wave) {
    return (
      <Card className="rounded-2xl border-border bg-card shadow-md">
        <CardHeader className="border-b border-border bg-muted/40 pb-4">
          <div className="flex items-center justify-between gap-2">
            <Badge variant="secondary">Informasi Gelombang</Badge>
            <span className="text-xs font-medium text-muted-foreground">
              SPMB Online
            </span>
          </div>
          <CardTitle className="pt-2 text-lg">
            Pendaftaran Belum Dibuka
          </CardTitle>
          <CardDescription className="text-xs">
            Saat ini belum ada gelombang pendaftaran yang aktif. Wali murid
            tetap dapat mengecek status pendaftaran sebelumnya.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-5">
          <Button variant="outline" asChild className="w-full gap-2">
            <Link href="/cek-status">
              <ClipboardCheck className="size-4 text-primary" />
              <span>Buka Halaman Cek Status</span>
            </Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const { wave } = waveInfo;
  const pct =
    wave.kuota > 0
      ? Math.min(100, Math.round((wave.terisiKuota / wave.kuota) * 100))
      : 0;
  const isFull = wave.sisaKuota === 0;

  return (
    <Card className="overflow-hidden rounded-2xl border-primary/25 bg-card shadow-md">
      <CardHeader className="border-b border-border bg-primary px-6 py-5 text-primary-foreground">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge className="bg-accent text-accent-foreground">
            {waveInfo.isOpenForRegistration
              ? "Pendaftaran Dibuka"
              : waveInfo.closedReason === "QUOTA_FULL"
                ? "Kuota Penuh"
                : "Di Luar Jadwal"}
          </Badge>
          <span className="text-xs font-medium text-primary-foreground/85">
            TA {wave.tahunAjaran}
          </span>
        </div>
        <CardTitle className="pt-2 text-xl font-bold">{wave.nama}</CardTitle>
        <CardDescription className="flex items-center gap-1.5 text-xs text-primary-foreground/85">
          <CalendarCheck2 className="size-3.5 shrink-0" />
          <span>
            {formatDateId(wave.tanggalMulai)} s.d.{" "}
            {formatDateId(wave.tanggalSelesai)}
          </span>
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5 p-6">
        {/* Progress Kuota */}
        <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium text-muted-foreground">
              <Users className="size-4 text-primary" />
              <span>Keterisian Kuota</span>
            </span>
            <span
              className={cn(
                "font-bold",
                isFull ? "text-destructive" : "text-primary"
              )}
            >
              Sisa {wave.sisaKuota} kursi
            </span>
          </div>

          <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={cn(
                "h-full transition-all",
                isFull
                  ? "bg-destructive"
                  : pct >= 80
                    ? "bg-accent"
                    : "bg-primary"
              )}
              style={{ width: `${pct}%` }}
            />
          </div>

          <p className="text-[11px] text-muted-foreground">
            Terisi <span className="font-semibold text-foreground">{wave.terisiKuota}</span> dari{" "}
            <span className="font-semibold text-foreground">{wave.kuota}</span> kuota murid
          </p>
        </div>

        {/* Berkas Ringkas */}
        <div className="space-y-2">
          <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Berkas Wajib Disiapkan
          </p>
          <ul className="space-y-1.5 text-xs text-foreground">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="size-3.5 shrink-0 text-primary" />
              <span>Kartu Keluarga (KK) &amp; Akta Kelahiran</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="size-3.5 shrink-0 text-primary" />
              <span>Pas Foto Calon Murid Terbaru</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="size-3.5 shrink-0 text-primary" />
              <span>Ijazah / SKL TK atau RA (Opsional)</span>
            </li>
          </ul>
        </div>

        {waveInfo.isOpenForRegistration ? (
          <Button size="lg" asChild className="w-full gap-2 font-semibold">
            <Link href="/daftar">
              <span>Daftar Sekarang</span>
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        ) : (
          <Button variant="outline" size="lg" asChild className="w-full gap-2">
            <Link href="/cek-status">
              <ClipboardCheck className="size-4 text-primary" />
              <span>Cek Status Pendaftaran</span>
            </Link>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

export default function LandingPage() {
  const waMessage = encodeURIComponent(
    "Assalamu'alaikum Panitia SPMB MI Bustanul Huda Dawuhan, saya ingin bertanya informasi pendaftaran murid baru."
  );
  const waHref = `https://wa.me/6281234567890?text=${waMessage}`;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <PublicNavbar />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-border bg-card">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-28 -right-28 size-96 rounded-full bg-primary/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 -left-24 size-80 rounded-full bg-accent/15 blur-3xl"
          />

          <div className="relative mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12">
              <div className="space-y-6">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="bg-accent text-accent-foreground">
                    <Sparkles className="size-3.5" />
                    <span>SPMB Online 2026/2027</span>
                  </Badge>
                  <Badge variant="outline" className="bg-background">
                    MI Bustanul Huda Dawuhan
                  </Badge>
                </div>

                <h1 className="text-3xl leading-[1.15] font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                  Membentuk Generasi{" "}
                  <span className="text-primary">
                    Qur&apos;ani, Berakhlakul Karimah,
                  </span>{" "}
                  dan Unggul Prestasi.
                </h1>

                <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                  Portal resmi Sistem Penerimaan Murid Baru (SPMB) MI Bustanul
                  Huda Dawuhan. Daftarkan putra-putri Anda secara mudah dari HP
                  maupun laptop, unggah berkas tanpa antre, dan pantau hasil
                  verifikasi panitia secara transparan.
                </p>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Button
                    size="lg"
                    asChild
                    className="h-11 w-full gap-2 px-6 font-semibold shadow-sm sm:w-auto"
                  >
                    <Link href="/daftar">
                      <FilePenLine className="size-4" />
                      <span>Isi Formulir Pendaftaran</span>
                    </Link>
                  </Button>

                  <Button
                    size="lg"
                    variant="outline"
                    asChild
                    className="h-11 w-full gap-2 bg-background px-6 sm:w-auto"
                  >
                    <Link href="/cek-status">
                      <ClipboardCheck className="size-4 text-primary" />
                      <span>Cek Status &amp; Cetak Bukti</span>
                    </Link>
                  </Button>
                </div>

                {/* Trust Indicators */}
                <div className="grid grid-cols-1 gap-3 border-t border-border pt-6 sm:grid-cols-3">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <CheckCircle2 className="size-4 shrink-0 text-primary" />
                    <span>100% Online dari HP &amp; Laptop</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <ShieldCheck className="size-4 shrink-0 text-primary" />
                    <span>Arsip Berkas Aman &amp; Privat</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <MessageCircle className="size-4 shrink-0 text-primary" />
                    <span>Layanan Informasi via WhatsApp</span>
                  </div>
                </div>
              </div>

              {/* Kartu Status Gelombang Live */}
              <div>
                <React.Suspense
                  fallback={
                    <Card className="rounded-2xl border-border bg-card">
                      <CardContent className="p-8 text-center text-xs text-muted-foreground">
                        Memuat informasi gelombang &amp; kuota aktif...
                      </CardContent>
                    </Card>
                  }
                >
                  <HeroWaveStatusCard />
                </React.Suspense>
              </div>
            </div>
          </div>
        </section>

        {/* Keunggulan Madrasah */}
        <section
          id="keunggulan"
          className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8"
        >
          <div className="mb-8 max-w-2xl space-y-2">
            <p className="text-xs font-semibold tracking-wider text-primary uppercase">
              Mengapa MI Bustanul Huda Dawuhan
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Pendidikan Dasar Islami yang Seimbang &amp; Menyenangkan
            </h2>
            <p className="text-sm text-muted-foreground">
              Mengintegrasikan nilai keislaman Ahlussunnah wal Jama&apos;ah
              dengan pembelajaran aktif untuk bekal masa depan anak.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {KEUNGGULAN_MADRASAH.map((item) => {
              const Icon = item.icon;
              return (
                <Card
                  key={item.title}
                  className="rounded-2xl border-border bg-card shadow-xs transition-shadow hover:shadow-sm"
                >
                  <CardContent className="space-y-3 p-6">
                    <div className="inline-flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Icon className="size-5" />
                    </div>
                    <h3 className="text-base font-bold text-foreground">
                      {item.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {item.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Alur Pendaftaran */}
        <section id="alur" className="border-y border-border bg-card/70">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
            <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-2">
                <p className="text-xs font-semibold tracking-wider text-primary uppercase">
                  Alur Pendaftaran Online
                </p>
                <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  4 Langkah Mudah Menjadi Murid Baru
                </h2>
              </div>
              <Button variant="outline" size="sm" asChild className="self-start sm:self-auto">
                <Link href="/daftar">
                  <span>Mulai Langkah 1</span>
                  <ArrowRight className="size-4 text-primary" />
                </Link>
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {ALUR_PENDAFTARAN.map((item) => {
                const Icon = item.icon;
                return (
                  <Card
                    key={item.step}
                    className="rounded-2xl border-border bg-card shadow-xs"
                  >
                    <CardContent className="space-y-3.5 p-6">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex size-9 items-center justify-center rounded-xl bg-primary text-xs font-bold text-primary-foreground">
                          {item.step}
                        </span>
                        <Icon className="size-5 text-muted-foreground" />
                      </div>
                      <h3 className="text-base font-bold text-foreground">
                        {item.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {item.description}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* Persyaratan & FAQ */}
        <section
          id="persyaratan"
          className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8"
        >
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            {/* Persyaratan */}
            <Card className="rounded-2xl border-border bg-card shadow-xs">
              <CardHeader>
                <div className="flex items-center gap-2.5">
                  <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <FileCheck2 className="size-5" />
                  </div>
                  <div>
                    <CardTitle className="text-lg">
                      Syarat &amp; Ketentuan Pendaftaran
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Pastikan dokumen berikut disiapkan sebelum mengisi form.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-3">
                  {PERSYARATAN_CALON.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-xs leading-relaxed text-foreground sm:text-sm"
                    >
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <Separator />

                <div className="flex items-start gap-2.5 rounded-xl border border-accent/30 bg-accent/10 p-3.5 text-xs text-foreground">
                  <Clock className="mt-0.5 size-4 shrink-0 text-accent" />
                  <div>
                    <p className="font-semibold">
                      Jam Layanan Verifikasi &amp; Sekretariat
                    </p>
                    <p className="text-muted-foreground">
                      Senin – Sabtu pukul 07.30 – 13.00 WIB di MI Bustanul Huda
                      Dawuhan.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* FAQ */}
            <Card className="rounded-2xl border-border bg-card shadow-xs">
              <CardHeader>
                <div className="flex items-center gap-2.5">
                  <div className="flex size-9 items-center justify-center rounded-xl bg-accent/15 text-accent">
                    <HelpCircle className="size-5" />
                  </div>
                  <div>
                    <CardTitle className="text-lg">
                      Pertanyaan yang Sering Diajukan
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Informasi penting untuk orang tua / wali murid baru.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {FAQ_LIST.map((faq) => (
                  <div
                    key={faq.question}
                    className="space-y-1 rounded-xl border border-border bg-background/60 p-3.5"
                  >
                    <p className="text-xs font-semibold text-foreground sm:text-sm">
                      {faq.question}
                    </p>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {faq.answer}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Bottom CTA Banner */}
        <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 sm:pb-16 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl bg-primary p-6 text-primary-foreground shadow-md sm:p-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 -right-20 size-72 rounded-full bg-accent/25 blur-2xl"
            />
            <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-2xl space-y-2">
                <Badge className="bg-accent text-accent-foreground">
                  Penerimaan Murid Baru
                </Badge>
                <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                  Siap Mendaftarkan Putra-Putri Anda?
                </h2>
                <p className="text-xs leading-relaxed text-primary-foreground/85 sm:text-sm">
                  Lakukan pendaftaran sekarang sebelum kuota gelombang terpenuhi,
                  atau hubungi panitia bila membutuhkan bantuan pengisian.
                </p>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
                <Button
                  size="lg"
                  variant="secondary"
                  asChild
                  className="w-full font-semibold sm:w-auto"
                >
                  <Link href="/daftar">
                    <FilePenLine className="size-4 text-primary" />
                    <span>Daftar Sekarang</span>
                  </Link>
                </Button>

                <Button
                  size="lg"
                  variant="outline"
                  asChild
                  className="w-full border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground sm:w-auto"
                >
                  <a href={waHref} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="size-4" />
                    <span>Tanya Panitia (WA)</span>
                  </a>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-card">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-[1.3fr_1fr_1fr]">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <GraduationCap className="size-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-foreground">
                    MI Bustanul Huda Dawuhan
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Sistem Penerimaan Murid Baru (SPMB)
                  </p>
                </div>
              </div>
              <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>
                  Desa Dawuhan, Kec. Wanayasa, Kab. Banjarnegara, Jawa Tengah
                </span>
              </p>
            </div>

            <div className="space-y-2.5 text-xs">
              <p className="font-semibold text-foreground uppercase">
                Tautan SPMB
              </p>
              <div className="flex flex-col gap-2 text-muted-foreground">
                <Link href="/daftar" className="hover:text-primary">
                  Formulir Pendaftaran
                </Link>
                <Link href="/cek-status" className="hover:text-primary">
                  Cek Status &amp; Cetak Bukti
                </Link>
                <Link href="/login" className="hover:text-primary">
                  Portal Panitia / Admin
                </Link>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <p className="font-semibold text-foreground uppercase">
                Kontak Panitia
              </p>
              <p className="text-muted-foreground">
                Layanan informasi orang tua/wali melalui WhatsApp dan kantor
                sekretariat madrasah.
              </p>
              <Button variant="outline" size="sm" asChild>
                <a href={waHref} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="size-3.5 text-primary" />
                  <span>Hubungi via WhatsApp</span>
                </a>
              </Button>
            </div>
          </div>

          <Separator className="my-6" />

          <div className="flex flex-col gap-2 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <p>© 2026 MI Bustanul Huda Dawuhan. Seluruh hak cipta dilindungi.</p>
            <p>Portal SPMB Online • Tema Madrasah Modern</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
