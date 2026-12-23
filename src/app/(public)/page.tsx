import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpenCheck,
  CalendarCheck2,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock,
  FileCheck2,
  FilePenLine,
  HeartHandshake,
  HelpCircle,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
} from "lucide-react";
import { getPublicRegistrationWaveInfo } from "@/features/pendaftaran/service";
import { getMadrasahSettings } from "@/features/pengaturan/service";
import { PublicFooter } from "@/components/organisms/public-footer";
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
    tag: "Karakter & Tahfidz",
    title: "Pembiasaan Ibadah & Al-Qur'an",
    description:
      "Pembiasaan sholat dhuha, sholat berjamaah, baca tulis Al-Qur'an, dan hafalan surat-surat pendek sejak kelas awal.",
  },
  {
    icon: Award,
    tag: "Standar Kemenag",
    title: "Kurikulum Terpadu & EMIS",
    description:
      "Perpaduan seimbang antara pendalaman ilmu agama Islam dan penguatan literasi, numerasi, serta sains dasar.",
  },
  {
    icon: HeartHandshake,
    tag: "Lingkungan Aman",
    title: "Madrasah Ramah Anak",
    description:
      "Suasana belajar nyaman, penuh perhatian, dan pembinaan akhlakul karimah oleh dewan guru berpengalaman.",
  },
  {
    icon: Sparkles,
    tag: "Pengembangan Bakat",
    title: "Ekstrakurikuler Berprestasi",
    description:
      "Pengembangan potensi melalui Pramuka, seni islami, olahraga, dan bimbingan kompetensi akademik maupun keagamaan.",
  },
] as const;

const ALUR_PENDAFTARAN = [
  {
    step: "01",
    icon: FilePenLine,
    title: "Isi Formulir Online",
    description:
      "Lengkapi biodata calon murid dan data orang tua/wali langsung dari HP atau laptop tanpa perlu antre.",
  },
  {
    step: "02",
    icon: Smartphone,
    title: "Unggah Berkas",
    description:
      "Foto atau scan KK, Akta Kelahiran, dan Pas Foto. Gambar dari kamera HP otomatis dikompres agar ringan.",
  },
  {
    step: "03",
    icon: FileCheck2,
    title: "Verifikasi Panitia",
    description:
      "Tim verifikator memeriksa kelengkapan data dan menginformasikan hasil melalui portal maupun WhatsApp.",
  },
  {
    step: "04",
    icon: ClipboardCheck,
    title: "Cetak Bukti & Daftar Ulang",
    description:
      "Pantau status diterima serta penempatan kelas di menu Cek Status, cetak SK/Bukti, dan lakukan daftar ulang.",
  },
] as const;

const PERSYARATAN_CALON = [
  "Berusia minimal 6 tahun pada bulan Juli tahun pelajaran berjalan (atau sesuai ketentuan madrasah).",
  "Scan / foto Kartu Keluarga (KK) asli yang terbaca jelas.",
  "Scan / foto Akta Kelahiran calon murid.",
  "Pas Foto calon murid terbaru berlatar merah atau biru.",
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
      "Gunakan menu Cek Status dengan memasukkan Nomor Pendaftaran (SPMB-YYYY-XXXX) beserta NIK atau Tanggal Lahir calon murid untuk melihat status verifikasi, kelas penempatan, dan mencetak bukti.",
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
      <Card className="overflow-hidden rounded-3xl border-border/80 bg-card/95 shadow-xl ring-1 ring-primary/10 backdrop-blur-xs">
        <CardHeader className="border-b border-border bg-gradient-to-br from-muted/60 to-card pb-5">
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
    <Card className="overflow-hidden rounded-3xl border-primary/25 bg-card shadow-xl ring-1 ring-accent/20">
      <CardHeader className="relative overflow-hidden border-b border-primary/20 bg-gradient-to-br from-primary via-primary to-primary/90 px-6 py-6 text-primary-foreground">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -right-12 size-40 rounded-full bg-accent/25 blur-2xl"
        />
        <div className="relative flex flex-wrap items-center justify-between gap-2">
          <Badge className="bg-accent text-accent-foreground shadow-xs">
            {waveInfo.isOpenForRegistration
              ? "Pendaftaran Dibuka"
              : waveInfo.closedReason === "QUOTA_FULL"
                ? "Kuota Penuh"
                : "Di Luar Jadwal"}
          </Badge>
          <span className="rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary-foreground">
            TA {wave.tahunAjaran}
          </span>
        </div>
        <CardTitle className="relative pt-3 text-xl font-bold tracking-tight sm:text-2xl">
          {wave.nama}
        </CardTitle>
        <CardDescription className="relative flex items-center gap-1.5 text-xs text-primary-foreground/90">
          <CalendarCheck2 className="size-3.5 shrink-0" />
          <span>
            {formatDateId(wave.tanggalMulai)} s.d.{" "}
            {formatDateId(wave.tanggalSelesai)}
          </span>
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5 p-6">
        {/* Progress Kuota */}
        <div className="space-y-2.5 rounded-2xl border border-border bg-muted/35 p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-foreground">
              <Users className="size-4 text-primary" />
              <span>Keterisian Kuota</span>
            </span>
            <Badge
              variant={isFull ? "destructive" : "secondary"}
              className={cn(
                "text-[11px] font-bold",
                !isFull && "bg-primary/10 text-primary"
              )}
            >
              Sisa {wave.sisaKuota} kursi
            </Badge>
          </div>

          <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-500",
                isFull
                  ? "bg-destructive"
                  : pct >= 80
                    ? "bg-accent"
                    : "bg-primary"
              )}
              style={{ width: `${pct}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span>
              Terisi{" "}
              <span className="font-semibold text-foreground">
                {wave.terisiKuota}
              </span>{" "}
              dari{" "}
              <span className="font-semibold text-foreground">{wave.kuota}</span>{" "}
              kuota
            </span>
            <span className="font-semibold text-foreground">{pct}%</span>
          </div>
        </div>

        {/* Berkas Ringkas */}
        <div className="space-y-2.5">
          <p className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
            Berkas Wajib Disiapkan
          </p>
          <ul className="space-y-2 text-xs text-foreground">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="size-4 shrink-0 text-primary" />
              <span>Kartu Keluarga (KK) &amp; Akta Kelahiran</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="size-4 shrink-0 text-primary" />
              <span>Pas Foto Calon Murid Terbaru</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="size-4 shrink-0 text-primary" />
              <span>Ijazah / SKL TK atau RA (Opsional)</span>
            </li>
          </ul>
        </div>

        {waveInfo.isOpenForRegistration ? (
          <Button
            size="lg"
            asChild
            className="h-11 w-full gap-2 rounded-xl font-semibold shadow-sm"
          >
            <Link href="/daftar">
              <span>Daftar Sekarang</span>
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        ) : (
          <Button
            variant="outline"
            size="lg"
            asChild
            className="h-11 w-full gap-2 rounded-xl"
          >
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

async function LandingJamLayanan() {
  const settings = await getMadrasahSettings();
  return (
    <p className="text-muted-foreground">
      {settings.jamLayanan} di {settings.namaMadrasah}.
    </p>
  );
}

async function LandingWaButton() {
  const settings = await getMadrasahSettings();
  const normalizedWa = settings.noWaPanitia
    .replace(/\D/g, "")
    .replace(/^0/, "62");
  const waMessage = encodeURIComponent(
    `Assalamu'alaikum Panitia SPMB ${settings.namaMadrasah}, saya ingin bertanya informasi pendaftaran murid baru.`
  );
  const waHref = `https://wa.me/${normalizedWa}?text=${waMessage}`;

  return (
    <Button
      size="lg"
      variant="outline"
      asChild
      className="h-11 w-full rounded-xl border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground sm:w-auto"
    >
      <a href={waHref} target="_blank" rel="noopener noreferrer">
        <MessageCircle className="size-4" />
        <span>Tanya Panitia (WA)</span>
      </a>
    </Button>
  );
}

async function LandingNavbar() {
  const settings = await getMadrasahSettings();
  return <PublicNavbar settings={settings} />;
}

async function LandingHeroBadges() {
  const settings = await getMadrasahSettings();
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <Badge className="gap-1.5 rounded-full bg-accent px-3 py-1 text-accent-foreground shadow-2xs">
        <Sparkles className="size-3.5" />
        <span>SPMB Online {settings.tahunAjaranAktif}</span>
      </Badge>
      <Badge
        variant="outline"
        className="rounded-full border-primary/25 bg-card/90 px-3 py-1 font-medium text-primary"
      >
        {settings.namaMadrasah}
      </Badge>
    </div>
  );
}

async function LandingHeroSubtitle() {
  const settings = await getMadrasahSettings();
  return (
    <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
      Portal resmi Sistem Penerimaan Murid Baru (SPMB) {settings.namaMadrasah}.
      Daftarkan putra-putri Anda dengan mudah dari HP maupun laptop, unggah
      berkas secara aman tanpa antre, dan pantau kelulusan secara transparan.
    </p>
  );
}

async function LandingCtaBadge() {
  const settings = await getMadrasahSettings();
  return (
    <Badge className="bg-accent text-accent-foreground shadow-2xs">
      Penerimaan Murid Baru {settings.tahunAjaranAktif}
    </Badge>
  );
}

async function LandingFooter() {
  const settings = await getMadrasahSettings();
  return <PublicFooter settings={settings} />;
}

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <React.Suspense fallback={<PublicNavbar />}>
        <LandingNavbar />
      </React.Suspense>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="bg-madrasah-pattern relative overflow-hidden border-b border-border bg-card">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-32 -right-32 size-[28rem] rounded-full bg-primary/12 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-32 -left-24 size-[24rem] rounded-full bg-accent/15 blur-3xl"
          />

          <div className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12">
              <div className="space-y-6">
                <React.Suspense
                  fallback={
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Badge className="gap-1.5 rounded-full bg-accent px-3 py-1 text-accent-foreground shadow-2xs">
                        <Sparkles className="size-3.5" />
                        <span>SPMB Online</span>
                      </Badge>
                    </div>
                  }
                >
                  <LandingHeroBadges />
                </React.Suspense>

                <h1 className="text-3xl leading-[1.18] font-extrabold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                  Membentuk Generasi{" "}
                  <span className="text-primary underline decoration-accent/50 decoration-4 underline-offset-4">
                    Qur&apos;ani, Berakhlakul Karimah,
                  </span>{" "}
                  dan Unggul Prestasi.
                </h1>

                <React.Suspense
                  fallback={
                    <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                      Portal resmi Sistem Penerimaan Murid Baru (SPMB). Daftarkan
                      putra-putri Anda dengan mudah dari HP maupun laptop,
                      unggah berkas secara aman tanpa antre, dan pantau
                      kelulusan secara transparan.
                    </p>
                  }
                >
                  <LandingHeroSubtitle />
                </React.Suspense>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Button
                    size="lg"
                    asChild
                    className="h-12 w-full gap-2 rounded-xl px-6 text-sm font-semibold shadow-md transition-transform hover:-translate-y-0.5 sm:w-auto"
                  >
                    <Link href="/daftar">
                      <FilePenLine className="size-4" />
                      <span>Isi Formulir Pendaftaran</span>
                      <ArrowRight className="size-4" />
                    </Link>
                  </Button>

                  <Button
                    size="lg"
                    variant="outline"
                    asChild
                    className="h-12 w-full gap-2 rounded-xl border-primary/25 bg-card/90 px-6 text-sm shadow-2xs hover:bg-primary/5 sm:w-auto"
                  >
                    <Link href="/cek-status">
                      <ClipboardCheck className="size-4 text-primary" />
                      <span>Cek Status &amp; Cetak Bukti</span>
                    </Link>
                  </Button>
                </div>

                {/* Highlight Pillar Strip */}
                <div className="grid grid-cols-1 gap-3 border-t border-border/80 pt-6 sm:grid-cols-3">
                  <div className="flex items-center gap-2.5 rounded-xl border border-border/70 bg-card/80 px-3.5 py-2.5 text-xs shadow-2xs">
                    <Smartphone className="size-4 shrink-0 text-primary" />
                    <span className="font-medium text-foreground">
                      Mudah via HP &amp; Laptop
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 rounded-xl border border-border/70 bg-card/80 px-3.5 py-2.5 text-xs shadow-2xs">
                    <ShieldCheck className="size-4 shrink-0 text-primary" />
                    <span className="font-medium text-foreground">
                      Arsip Aman &amp; Terintegrasi EMIS
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 rounded-xl border border-border/70 bg-card/80 px-3.5 py-2.5 text-xs shadow-2xs">
                    <MessageCircle className="size-4 shrink-0 text-accent" />
                    <span className="font-medium text-foreground">
                      Layanan Panitia via WhatsApp
                    </span>
                  </div>
                </div>
              </div>

              {/* Kartu Status Gelombang Live */}
              <div>
                <React.Suspense
                  fallback={
                    <Card className="rounded-3xl border-border bg-card shadow-lg">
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
          className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-18 lg:px-8"
        >
          <div className="mb-10 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-bold tracking-wider text-primary uppercase">
                Mengapa MI Bustanul Huda Dawuhan
              </p>
              <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
                Pendidikan Dasar Islami yang Seimbang &amp; Menyenangkan
              </h2>
            </div>
            <p className="max-w-md text-xs leading-relaxed text-muted-foreground sm:text-sm">
              Mengintegrasikan nilai keislaman Ahlussunnah wal Jama&apos;ah
              dengan pembelajaran aktif untuk bekal masa depan anak.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {KEUNGGULAN_MADRASAH.map((item) => {
              const Icon = item.icon;
              return (
                <Card
                  key={item.title}
                  className="group rounded-2xl border-border bg-card shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg"
                >
                  <CardContent className="space-y-4 p-6">
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/15 transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                        <Icon className="size-5" />
                      </div>
                      <Badge
                        variant="secondary"
                        className="bg-accent/10 text-[10px] font-semibold text-accent"
                      >
                        {item.tag}
                      </Badge>
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="text-base font-bold text-foreground">
                        {item.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {item.description}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Alur Pendaftaran */}
        <section id="alur" className="border-y border-border bg-card/70">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-18 lg:px-8">
            <div className="mb-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-2">
                <p className="text-xs font-bold tracking-wider text-primary uppercase">
                  Alur Pendaftaran Online
                </p>
                <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
                  4 Langkah Mudah Menjadi Murid Baru
                </h2>
              </div>
              <Button
                variant="outline"
                size="sm"
                asChild
                className="self-start border-primary/25 bg-card sm:self-auto"
              >
                <Link href="/daftar">
                  <span>Mulai Langkah 1</span>
                  <ArrowRight className="size-4 text-primary" />
                </Link>
              </Button>
            </div>

            <div className="relative">
              {/* Garis konektor timeline desktop */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-11 right-12 left-12 hidden h-0.5 bg-gradient-to-r from-primary/20 via-primary/40 to-accent/30 lg:block"
              />

              <div className="relative grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {ALUR_PENDAFTARAN.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Card
                      key={item.step}
                      className="rounded-2xl border-border bg-card shadow-xs transition-all duration-300 hover:border-primary/35 hover:shadow-md"
                    >
                      <CardContent className="space-y-4 p-6">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex size-10 items-center justify-center rounded-xl bg-primary text-xs font-extrabold text-primary-foreground shadow-sm ring-4 ring-card">
                            {item.step}
                          </span>
                          <div className="flex size-9 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                            <Icon className="size-4" />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <h3 className="text-base font-bold text-foreground">
                            {item.title}
                          </h3>
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            {item.description}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Persyaratan & FAQ Accordion */}
        <section
          id="persyaratan"
          className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-18 lg:px-8"
        >
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            {/* Persyaratan */}
            <Card className="rounded-2xl border-border bg-card shadow-xs">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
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

                <div className="flex items-start gap-3 rounded-xl border border-accent/30 bg-accent/10 p-4 text-xs text-foreground">
                  <Clock className="mt-0.5 size-4 shrink-0 text-accent" />
                  <div className="space-y-0.5">
                    <p className="font-semibold">
                      Jam Layanan Verifikasi &amp; Sekretariat
                    </p>
                    <React.Suspense
                      fallback={
                        <p className="text-muted-foreground">
                          Senin – Sabtu pukul 07.30 – 13.00 WIB di MI Bustanul
                          Huda Dawuhan.
                        </p>
                      }
                    >
                      <LandingJamLayanan />
                    </React.Suspense>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* FAQ Interaktif */}
            <Card className="rounded-2xl border-border bg-card shadow-xs">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-accent/15 text-accent">
                    <HelpCircle className="size-5" />
                  </div>
                  <div>
                    <CardTitle className="text-lg">
                      Pertanyaan yang Sering Diajukan
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Klik pertanyaan untuk melihat jawaban lengkap panitia.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {FAQ_LIST.map((faq, idx) => (
                  <details
                    key={faq.question}
                    open={idx === 0}
                    className="group rounded-xl border border-border bg-background/70 transition-colors open:border-primary/30 open:bg-primary/5"
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 text-xs font-semibold text-foreground sm:text-sm">
                      <span>{faq.question}</span>
                      <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180 group-open:text-primary" />
                    </summary>
                    <div className="px-4 pb-4 text-xs leading-relaxed text-muted-foreground">
                      {faq.answer}
                    </div>
                  </details>
                ))}
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Bottom CTA Banner */}
        <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6 sm:pb-18 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-primary to-primary/90 p-7 text-primary-foreground shadow-xl ring-1 ring-accent/25 sm:p-11">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-24 size-80 rounded-full bg-accent/25 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -left-16 size-64 rounded-full bg-primary-foreground/10 blur-2xl"
            />
            <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-2xl space-y-2.5">
                <React.Suspense
                  fallback={
                    <Badge className="bg-accent text-accent-foreground shadow-2xs">
                      Penerimaan Murid Baru
                    </Badge>
                  }
                >
                  <LandingCtaBadge />
                </React.Suspense>
                <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                  Siap Mendaftarkan Putra-Putri Anda?
                </h2>
                <p className="text-xs leading-relaxed text-primary-foreground/90 sm:text-sm">
                  Lakukan pendaftaran sekarang sebelum kuota gelombang terpenuhi,
                  atau hubungi panitia bila membutuhkan pendampingan pengisian.
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Button
                  size="lg"
                  variant="secondary"
                  asChild
                  className="h-11 w-full rounded-xl font-semibold shadow-sm sm:w-auto"
                >
                  <Link href="/daftar">
                    <FilePenLine className="size-4 text-primary" />
                    <span>Daftar Sekarang</span>
                  </Link>
                </Button>

                <React.Suspense fallback={null}>
                  <LandingWaButton />
                </React.Suspense>
              </div>
            </div>
          </div>
        </section>
      </main>

      <React.Suspense fallback={<PublicFooter />}>
        <LandingFooter />
      </React.Suspense>
    </div>
  );
}
