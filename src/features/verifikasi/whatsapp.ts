import type { StatusPendaftaran } from "@/generated/prisma/client";

export interface WhatsappMessageInput {
  noHpWa: string;
  namaLengkap: string;
  nomorPendaftaran: string;
  status: StatusPendaftaran;
  catatanVerifikasi?: string | null;
}

/**
 * Mengonversi nomor HP Indonesia (08... / +628... / 628...) menjadi format `628...` untuk wa.me.
 */
export function formatPhoneToWhatsappId(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, "");
  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith("62")) {
    return digits;
  }
  return `62${digits}`;
}

/**
 * Membuat link WhatsApp (`https://wa.me/62...`) berisi pesan status pendaftaran siswa
 * agar panitia dapat langsung menghubungi wali murid.
 */
export function buildWhatsappStatusLink(input: WhatsappMessageInput): string {
  const waPhone = formatPhoneToWhatsappId(input.noHpWa);

  let statusMessage = "";
  switch (input.status) {
    case "DRAFT":
      statusMessage =
        "Data pendaftaran Ananda sedang disiapkan dalam *Draft* oleh Guru Penanggung Jawab dan akan segera diajukan ke Tim Verifikator.";
      break;
    case "MENUNGGU_VERIFIKASI":
      statusMessage =
        "Data pendaftaran Ananda telah kami terima dan saat ini berstatus *Menunggu Verifikasi* oleh Panitia SPMB.";
      break;
    case "PERLU_PERBAIKAN":
      statusMessage =
        "Berkas pendaftaran Ananda berstatus *Perlu Perbaikan*. Mohon melengkapi/memperbaiki berkas sesuai catatan panitia.";
      break;
    case "TERVERIFIKASI":
      statusMessage =
        "Alhamdulillah, berkas pendaftaran Ananda dinyatakan *Terverifikasi Lengkap*. Mohon menunggu pengumuman hasil seleksi selanjutnya.";
      break;
    case "DITERIMA":
      statusMessage =
        "Selamat! Ananda dinyatakan *DITERIMA* sebagai calon murid baru MI Bustanul Huda Dawuhan. Silakan melakukan daftar ulang sesuai jadwal panitia.";
      break;
    case "DITOLAK":
      statusMessage =
        "Mohon maaf, pendaftaran Ananda belum dapat diterima pada gelombang ini.";
      break;
  }

  const lines = [
    `Assalamu'alaikum Bapak/Ibu Wali Murid dari *${input.namaLengkap}*,`,
    "",
    `Kami dari *Panitia SPMB MI Bustanul Huda Dawuhan* menginformasikan status pendaftaran dengan nomor *${input.nomorPendaftaran}*:`,
    statusMessage,
  ];

  if (input.catatanVerifikasi && input.catatanVerifikasi.trim().length > 0) {
    lines.push("", `Catatan Panitia: _${input.catatanVerifikasi.trim()}_`);
  }

  lines.push(
    "",
    "Anda juga dapat memantau status dan mencetak bukti pendaftaran melalui portal Cek Status SPMB.",
    "Terima kasih. Wassalamu'alaikum warahmatullahi wabarakatuh."
  );

  return `https://wa.me/${waPhone}?text=${encodeURIComponent(lines.join("\n"))}`;
}
