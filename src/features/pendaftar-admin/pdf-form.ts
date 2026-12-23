import { jsPDF } from "jspdf";
import autoTable, { type RowInput } from "jspdf-autotable";
import type { PendaftarPdfFormData } from "@/features/pendaftar-admin/schema";
import {
  DEFAULT_MADRASAH_SETTINGS,
  type MadrasahSettingsData,
} from "@/features/pengaturan/schema";

// Ukuran kertas F4 Indonesia (215 mm x 330 mm) dengan margin 1 cm (10 mm) di setiap sisi
const F4_FORMAT: [number, number] = [215, 330];
const PAGE_MARGIN = 10;
const CONTENT_WIDTH = F4_FORMAT[0] - PAGE_MARGIN * 2; // 195 mm
const CONTENT_RIGHT = F4_FORMAT[0] - PAGE_MARGIN; // 205 mm
const PAGE_CENTER = F4_FORMAT[0] / 2; // 107.5 mm
const PAGE_BOTTOM_LIMIT = F4_FORMAT[1] - PAGE_MARGIN; // 320 mm

// Grid 4 kolom presisi (total = 195 mm): 43 + 54.5 + 43 + 54.5
const COL_LABEL_W = 43;
const COL_VALUE_W = 54.5;

// Palet warna RGB (tanpa hardcoded hex sesuai aturan proyek)
const COLOR_PRIMARY: [number, number, number] = [5, 150, 105];
const COLOR_DARK: [number, number, number] = [15, 23, 42];
const COLOR_MUTED: [number, number, number] = [100, 116, 139];
const COLOR_BORDER: [number, number, number] = [186, 198, 212];
const COLOR_SURFACE: [number, number, number] = [241, 245, 249];
const COLOR_ACCENT: [number, number, number] = [217, 119, 6];

function formatDateId(isoDate: string): string {
  if (!isoDate) {
    return "";
  }
  const normalized =
    isoDate.length === 10 ? `${isoDate}T00:00:00.000Z` : isoDate;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) {
    return isoDate;
  }
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function cleanVal(value: string | null | undefined, fallback = "-"): string {
  const trimmed = (value ?? "").trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

function isPrefilled(
  student: PendaftarPdfFormData | null
): student is PendaftarPdfFormData {
  return student !== null;
}

function renderSectionHeading(doc: jsPDF, title: string, y: number): number {
  doc.setFillColor(...COLOR_PRIMARY);
  doc.rect(PAGE_MARGIN, y, CONTENT_WIDTH, 5.8, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.3);
  doc.setTextColor(255, 255, 255);
  doc.text(title, PAGE_MARGIN + 2.5, y + 4.1);
  return y + 5.8;
}

function renderFormGridTable(
  doc: jsPDF,
  startY: number,
  rows: RowInput[],
  prefilled: boolean
): number {
  autoTable(doc, {
    startY,
    margin: {
      left: PAGE_MARGIN,
      right: PAGE_MARGIN,
      bottom: PAGE_MARGIN,
    },
    theme: "grid",
    body: rows,
    rowPageBreak: "avoid",
    styles: {
      font: "helvetica",
      fontSize: 8.2,
      cellPadding: { top: 1.65, right: 2.2, bottom: 1.65, left: 2.2 },
      minCellHeight: prefilled ? 6.3 : 6.8,
      textColor: COLOR_DARK,
      lineColor: COLOR_BORDER,
      lineWidth: 0.2,
      valign: "middle",
      overflow: "linebreak",
    },
    columnStyles: {
      0: {
        cellWidth: COL_LABEL_W,
        fontStyle: "bold",
        fillColor: COLOR_SURFACE,
        textColor: COLOR_DARK,
      },
      1: {
        cellWidth: COL_VALUE_W,
      },
      2: {
        cellWidth: COL_LABEL_W,
        fontStyle: "bold",
        fillColor: COLOR_SURFACE,
        textColor: COLOR_DARK,
      },
      3: {
        cellWidth: COL_VALUE_W,
      },
    },
  });

  const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } })
    .lastAutoTable?.finalY;
  return (finalY ?? startY) + 2.8;
}

function renderPdfLogoSlot(
  doc: jsPDF,
  dataUrl: string,
  boxX: number,
  boxY: number,
  boxSize: number
): void {
  const trimmed = dataUrl.trim();
  if (trimmed.length > 0) {
    try {
      const props = doc.getImageProperties(trimmed);
      const ratio =
        props.width > 0 && props.height > 0 ? props.width / props.height : 1;
      let drawW = boxSize;
      let drawH = boxSize;
      if (ratio > 1) {
        drawH = boxSize / ratio;
      } else if (ratio < 1) {
        drawW = boxSize * ratio;
      }
      const drawX = boxX + (boxSize - drawW) / 2;
      const drawY = boxY + (boxSize - drawH) / 2;
      const upper = trimmed.slice(0, 40).toUpperCase();
      const format = upper.includes("IMAGE/JPEG") || upper.includes("IMAGE/JPG")
        ? "JPEG"
        : upper.includes("IMAGE/WEBP")
          ? "WEBP"
          : "PNG";
      doc.addImage(trimmed, format, drawX, drawY, drawW, drawH);
      return;
    } catch {
      // Fallback ke kotak emblem jika gambar gagal didekode
    }
  }

  doc.setDrawColor(...COLOR_PRIMARY);
  doc.setFillColor(...COLOR_SURFACE);
  doc.setLineWidth(0.35);
  doc.roundedRect(boxX, boxY, boxSize, boxSize, 2, 2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(...COLOR_PRIMARY);
  doc.text("LOGO", boxX + boxSize / 2, boxY + boxSize / 2 - 0.5, {
    align: "center",
  });
  doc.setFontSize(5.5);
  doc.setTextColor(...COLOR_MUTED);
  doc.text("SPMB", boxX + boxSize / 2, boxY + boxSize / 2 + 3.2, {
    align: "center",
  });
}

function renderSinglePageFormulir(
  doc: jsPDF,
  student: PendaftarPdfFormData | null,
  settings: MadrasahSettingsData,
  options?: { waveLabel?: string; isFirstDocument?: boolean }
): void {
  const prefilled = isPrefilled(student);

  if (!options?.isFirstDocument) {
    doc.addPage(F4_FORMAT, "portrait");
  }

  // =========================================================================
  // KOP MADRASAH DINAMIS (Y = 10 .. 31.6)
  // =========================================================================
  const showLeftLogo =
    settings.kopPosisiLogo === "KIRI" ||
    settings.kopPosisiLogo === "KIRI_KANAN";
  const showRightLogo =
    settings.kopPosisiLogo === "KANAN" ||
    settings.kopPosisiLogo === "KIRI_KANAN";
  const isCentered = settings.kopPerataanText === "TENGAH";
  const logoSize = 17.5;
  const logoY = PAGE_MARGIN + 1;

  if (showLeftLogo) {
    renderPdfLogoSlot(
      doc,
      settings.kopLogoKiriDataUrl,
      PAGE_MARGIN,
      logoY,
      logoSize
    );
  }
  if (showRightLogo) {
    renderPdfLogoSlot(
      doc,
      settings.kopLogoKananDataUrl,
      CONTENT_RIGHT - logoSize,
      logoY,
      logoSize
    );
  }

  const leftReserve = showLeftLogo ? logoSize + 3.5 : 0;
  const rightReserve = showRightLogo ? logoSize + 3.5 : 0;
  const symmetricReserve = Math.max(leftReserve, rightReserve);
  const textX = isCentered ? PAGE_CENTER : PAGE_MARGIN + leftReserve;
  const textAlign: "center" | "left" = isCentered ? "center" : "left";
  const textMaxWidth = isCentered
    ? CONTENT_WIDTH - symmetricReserve * 2
    : CONTENT_WIDTH - leftReserve - rightReserve;

  let kopCursorY = 12.8;
  if (settings.kopBaris1.trim().length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.6);
    doc.setTextColor(...COLOR_MUTED);
    const lines1 = doc.splitTextToSize(
      settings.kopBaris1.toUpperCase(),
      textMaxWidth
    ) as string[];
    doc.text(lines1, textX, kopCursorY, { align: textAlign });
    kopCursorY += Math.max(4.4, lines1.length * 3.4 + 0.8);
  } else {
    kopCursorY += 1.2;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...COLOR_DARK);
  const nameLines = doc.splitTextToSize(
    settings.namaMadrasah.toUpperCase(),
    textMaxWidth
  ) as string[];
  doc.text(nameLines, textX, kopCursorY, { align: textAlign });
  kopCursorY += Math.max(4.2, nameLines.length * 4.4);

  if (settings.kopBaris2.trim().length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.6);
    doc.setTextColor(...COLOR_PRIMARY);
    const lines2 = doc.splitTextToSize(
      settings.kopBaris2.toUpperCase(),
      textMaxWidth
    ) as string[];
    doc.text(lines2, textX, kopCursorY, { align: textAlign });
    kopCursorY += Math.max(3.6, lines2.length * 3.2 + 0.6);
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(...COLOR_MUTED);
  const addrLines = doc.splitTextToSize(
    `NPSN: ${settings.npsn}  |  ${settings.alamatMadrasah}`,
    textMaxWidth
  ) as string[];
  doc.text(addrLines, textX, kopCursorY, { align: textAlign });
  kopCursorY += Math.max(3.2, addrLines.length * 3.1);

  const secondaryKopParts = [
    `Tahun Ajaran: ${prefilled ? student.tahunAjaran : settings.tahunAjaranAktif}`,
    `WA Panitia: ${settings.noWaPanitia}`,
    settings.kopKontak.trim(),
  ].filter(Boolean);

  const secLines = doc.splitTextToSize(
    secondaryKopParts.join("  |  "),
    textMaxWidth
  ) as string[];
  doc.text(secLines, textX, kopCursorY, { align: textAlign });
  kopCursorY += Math.max(2.6, (secLines.length - 1) * 3.0 + 2.2);

  // Garis Kop Ganda dinamis (mengikuti tinggi baris kop + logo)
  const dividerY = Math.max(30.6, kopCursorY, logoY + logoSize + 2);
  doc.setDrawColor(...COLOR_PRIMARY);
  doc.setLineWidth(0.75);
  doc.line(PAGE_MARGIN, dividerY, CONTENT_RIGHT, dividerY);
  doc.setLineWidth(0.25);
  doc.line(PAGE_MARGIN, dividerY + 1.2, CONTENT_RIGHT, dividerY + 1.2);

  // Judul Formulir
  const titleY = dividerY + 5.8;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(...COLOR_DARK);
  doc.text(
    "FORMULIR PENDAFTARAN CALON MURID BARU (EMIS 4.0 & KK)",
    PAGE_CENTER,
    titleY,
    { align: "center" }
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.2);
  doc.setTextColor(...COLOR_MUTED);
  doc.text(
    prefilled
      ? "Dokumen Tercetak Otomatis dari Sistem SPMB — Harap periksa kesesuaian dengan KK & Akta Kelahiran asli"
      : "Formulir Isian Manual — Mohon diisi dengan huruf kapital yang jelas sesuai Kartu Keluarga & Akta Kelahiran",
    PAGE_CENTER,
    titleY + 3.8,
    { align: "center" }
  );

  let y = titleY + 7.4;

  // =========================================================================
  // A. INFORMASI PENDAFTARAN
  // =========================================================================
  y = renderSectionHeading(doc, "A. INFORMASI PENDAFTARAN", y);
  const aRows: RowInput[] = [
    [
      "No. Pendaftaran",
      prefilled ? student.nomorPendaftaran : "SPMB -        -        (Petugas)",
      "Gelombang / TA",
      prefilled
        ? `${student.gelombangNama} (${student.tahunAjaran})`
        : options?.waveLabel || `Gel. ........ (${settings.tahunAjaranAktif})`,
    ],
    [
      "Guru / Penginput",
      prefilled
        ? cleanVal(student.penanggungJawabName, "Pendaftaran Mandiri")
        : "",
      "Status Berkas",
      prefilled
        ? student.status
        : "[ ] Baru    [ ] Perbaikan",
    ],
  ];
  y = renderFormGridTable(doc, y, aRows, prefilled);

  // =========================================================================
  // B. IDENTITAS CALON MURID
  // =========================================================================
  y = renderSectionHeading(
    doc,
    "B. IDENTITAS CALON MURID (SESUAI AKTA KELAHIRAN & KARTU KELUARGA)",
    y
  );
  const jkText = prefilled
    ? student.jenisKelamin === "LAKI_LAKI"
      ? "[v] Laki-laki    [ ] Perempuan"
      : "[ ] Laki-laki    [v] Perempuan"
    : "[ ] Laki-laki    [ ] Perempuan";

  const ttlText = prefilled
    ? `${student.tempatLahir}, ${formatDateId(student.tanggalLahir)}`
    : ",    Tgl     /     /    ";

  const bRows: RowInput[] = [
    [
      "1. Nama Lengkap",
      {
        content: prefilled ? student.namaLengkap : "",
        colSpan: 3,
      },
    ],
    [
      "2. NIK Murid (16 Digit)",
      prefilled ? student.nik : "",
      "3. No. Kartu Keluarga",
      prefilled ? student.noKk : "",
    ],
    [
      "4. NISN (Jika Ada)",
      prefilled ? cleanVal(student.nisn) : "",
      "5. No. Akta Kelahiran",
      prefilled ? cleanVal(student.noAktaLahir) : "",
    ],
    [
      "6. Tempat, Tgl Lahir",
      ttlText,
      "7. Jenis Kelamin",
      jkText,
    ],
    [
      "8. Agama",
      prefilled ? student.agama : "[ ] Islam   [ ] Lainnya",
      "9. Kewarganegaraan",
      prefilled ? student.kewarganegaraan : "[ ] WNI     [ ] WNA",
    ],
    [
      "10. Anak Ke / Saudara",
      prefilled
        ? `Anak ke-${cleanVal(student.anakKe)} dari ${cleanVal(student.jumlahSaudara)}`
        : "Ke- ...... dari ...... bersaudara",
      "11. Tinggal Bersama",
      prefilled
        ? cleanVal(student.tinggalDengan)
        : "[ ] Ortu  [ ] Wali  [ ] Lainnya",
    ],
    [
      "12. Cita-Cita & Hobi",
      prefilled
        ? `${cleanVal(student.citaCita)} / ${cleanVal(student.hobi)}`
        : "Cita:           / Hobi:",
      "13. Jarak & Transp.",
      prefilled
        ? `${cleanVal(student.jarakKeSekolah)} / ${cleanVal(student.transportasi)}`
        : "Jarak:          / Trans:",
    ],
    [
      "14. Asal TK / RA",
      prefilled ? cleanVal(student.asalSekolah) : "",
      "15. NPSN TK & No. KIP",
      prefilled
        ? `NPSN: ${cleanVal(student.npsnAsal)} | KIP: ${cleanVal(student.noKip)}`
        : "NPSN:            / KIP:",
    ],
  ];
  y = renderFormGridTable(doc, y, bRows, prefilled);

  // =========================================================================
  // C. ALAMAT TEMPAT TINGGAL (SESUAI KK)
  // =========================================================================
  y = renderSectionHeading(
    doc,
    "C. ALAMAT TEMPAT TINGGAL (SESUAI KARTU KELUARGA)",
    y
  );
  const cRows: RowInput[] = [
    [
      "1. Alamat (Dusun/Jln)",
      {
        content: prefilled ? student.alamat : "",
        colSpan: 3,
      },
    ],
    [
      "2. RT / RW & Kode Pos",
      prefilled
        ? `RT ${cleanVal(student.rt)} / RW ${cleanVal(student.rw)} (${cleanVal(student.kodePos)})`
        : "RT     / RW     Kode Pos:",
      "3. Desa / Kelurahan",
      prefilled ? cleanVal(student.desaKelurahan) : "",
    ],
    [
      "4. Kecamatan",
      prefilled ? cleanVal(student.kecamatan) : "",
      "5. Kab./Kota & Prov.",
      prefilled
        ? `${cleanVal(student.kabupaten)}, ${cleanVal(student.provinsi)}`
        : "",
    ],
  ];
  y = renderFormGridTable(doc, y, cRows, prefilled);

  // =========================================================================
  // D. DATA KEPALA KELUARGA & AYAH KANDUNG
  // =========================================================================
  y = renderSectionHeading(
    doc,
    "D. DATA KEPALA KELUARGA, KONTAK WALI & AYAH KANDUNG",
    y
  );
  const dRows: RowInput[] = [
    [
      "1. Kepala Keluarga",
      prefilled
        ? cleanVal(student.namaKepalaKeluarga, student.namaAyah)
        : "",
      "2. No. HP / WhatsApp",
      prefilled ? student.noHpWa : "08",
    ],
    [
      "3. Nama Ayah Kandung",
      prefilled ? student.namaAyah : "",
      "4. Status & NIK Ayah",
      prefilled
        ? `${cleanVal(student.statusAyah, "Masih Hidup")} (${cleanVal(student.nikAyah)})`
        : "[ ] Hidup [ ] Wafat | NIK:",
    ],
    [
      "5. TTL Ayah Kandung",
      prefilled
        ? `${cleanVal(student.tempatLahirAyah)}, ${cleanVal(formatDateId(student.tanggalLahirAyah))}`
        : ",    Tgl     /     /    ",
      "6. Pendidikan & Email",
      prefilled
        ? `${cleanVal(student.pendidikanAyah)} | ${cleanVal(student.emailOrtu)}`
        : "Pend:",
    ],
    [
      "7. Pekerjaan Ayah",
      prefilled ? cleanVal(student.pekerjaanAyah) : "",
      "8. Penghasilan / Bln",
      prefilled ? cleanVal(student.penghasilanAyah) : "",
    ],
  ];
  y = renderFormGridTable(doc, y, dRows, prefilled);

  // =========================================================================
  // E. DATA IBU KANDUNG
  // =========================================================================
  y = renderSectionHeading(
    doc,
    "E. DATA IBU KANDUNG (SESUAI KARTU KELUARGA)",
    y
  );
  const eRows: RowInput[] = [
    [
      "1. Nama Ibu Kandung",
      prefilled ? student.namaIbu : "",
      "2. Status & NIK Ibu",
      prefilled
        ? `${cleanVal(student.statusIbu, "Masih Hidup")} (${cleanVal(student.nikIbu)})`
        : "[ ] Hidup [ ] Wafat | NIK:",
    ],
    [
      "3. TTL Ibu Kandung",
      prefilled
        ? `${cleanVal(student.tempatLahirIbu)}, ${cleanVal(formatDateId(student.tanggalLahirIbu))}`
        : ",    Tgl     /     /    ",
      "4. Pendidikan Ibu",
      prefilled ? cleanVal(student.pendidikanIbu) : "",
    ],
    [
      "5. Pekerjaan Ibu",
      prefilled ? cleanVal(student.pekerjaanIbu) : "",
      "6. Penghasilan / Bln",
      prefilled ? cleanVal(student.penghasilanIbu) : "",
    ],
  ];
  y = renderFormGridTable(doc, y, eRows, prefilled);

  // =========================================================================
  // F. DATA WALI (OPSIONAL)
  // =========================================================================
  y = renderSectionHeading(
    doc,
    "F. DATA WALI (DIISI APABILA MURID TINGGAL BERSAMA WALI)",
    y
  );
  const fRows: RowInput[] = [
    [
      "1. Nama & Hub. Wali",
      prefilled
        ? `${cleanVal(student.namaWali)} (${cleanVal(student.hubunganWali)})`
        : "",
      "2. NIK Wali (16 Digit)",
      prefilled ? cleanVal(student.nikWali) : "",
    ],
    [
      "3. Pend. & Pekerjaan",
      prefilled
        ? `${cleanVal(student.pendidikanWali)} / ${cleanVal(student.pekerjaanWali)}`
        : "",
      "4. Penghasilan / Bln",
      prefilled ? cleanVal(student.penghasilanWali) : "",
    ],
  ];
  y = renderFormGridTable(doc, y, fRows, prefilled);

  // =========================================================================
  // G. CHECKLIST KELENGKAPAN BERKAS (3 KOLOM SIMETRIS = 195 MM)
  // =========================================================================
  y = renderSectionHeading(
    doc,
    "G. CHECKLIST KELENGKAPAN BERKAS PERSYARATAN",
    y
  );
  const docSet = new Set(prefilled ? student.dokumenJenisList : []);
  const markDoc = (jenis: string) => (docSet.has(jenis) ? "[v]" : "[ ]");
  const gRows: RowInput[] = [
    [
      `${markDoc("KARTU_KELUARGA")}  Fotokopi / Scan Kartu Keluarga (KK)`,
      `${markDoc("AKTA_KELAHIRAN")}  Fotokopi / Scan Akta Kelahiran`,
      `${markDoc("PAS_FOTO")}  Pas Foto Terbaru (3x4)`,
    ],
    [
      `${markDoc("IJAZAH_TK_RA")}  Ijazah / SKL TK / RA (Opsional)`,
      `${markDoc("KIP_PKH_KKS")}  Kartu KIP / PKH / KKS (Jika Ada)`,
      "Berkas fisik wajib dibawa saat daftar ulang",
    ],
  ];
  autoTable(doc, {
    startY: y,
    margin: { left: PAGE_MARGIN, right: PAGE_MARGIN, bottom: PAGE_MARGIN },
    theme: "grid",
    body: gRows,
    rowPageBreak: "avoid",
    styles: {
      font: "helvetica",
      fontSize: 8,
      cellPadding: { top: 1.65, right: 2.2, bottom: 1.65, left: 2.2 },
      minCellHeight: 6.2,
      textColor: COLOR_DARK,
      lineColor: COLOR_BORDER,
      lineWidth: 0.2,
      valign: "middle",
    },
    columnStyles: {
      0: { cellWidth: 65 },
      1: { cellWidth: 65 },
      2: { cellWidth: 65 },
    },
  });

  const afterG =
    (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? y + 12;

  // =========================================================================
  // PERNYATAAN & PENGESAHAN (TERJANGKAR RAPI DI BAGIAN BAWAH HALAMAN F4)
  // =========================================================================
  const stmtBoxH = 10.5;
  const sigStartY = Math.max(afterG + 3, PAGE_BOTTOM_LIMIT - 43.5);

  // Kotak Pernyataan
  doc.setDrawColor(...COLOR_ACCENT);
  doc.setFillColor(...COLOR_SURFACE);
  doc.setLineWidth(0.3);
  doc.rect(PAGE_MARGIN, sigStartY, CONTENT_WIDTH, stmtBoxH, "FD");
  doc.setFont("helvetica", "italic");
  doc.setFontSize(7.4);
  doc.setTextColor(...COLOR_DARK);
  doc.text(
    "Pernyataan: Saya menyatakan seluruh data yang diisikan pada formulir ini benar dan sesuai dokumen resmi (KK & Akta Kelahiran). Apabila ditemukan ketidaksesuaian di kemudian hari, saya bersedia dilakukan penyesuaian oleh Panitia SPMB.",
    PAGE_MARGIN + 2.5,
    sigStartY + 4.1,
    { maxWidth: CONTENT_WIDTH - 5 }
  );

  // Blok Tanda Tangan + Kotak Pas Foto 3x4 di Tengah
  const ttdLabelY = sigStartY + stmtBoxH + 6;
  const ttdLineOffset = Math.min(
    18,
    Math.max(12, PAGE_BOTTOM_LIMIT - ttdLabelY - 5.5)
  );
  const dateDisplay = prefilled
    ? formatDateId(student.createdAtIso)
    : "........ / ................ / 202....";

  // Kotak Pas Foto 3x4 (18 mm x 23 mm) simetris di tengah antar tanda tangan
  const fotoW = 18;
  const fotoH = 23;
  const fotoX = PAGE_CENTER - fotoW / 2;
  const fotoY = sigStartY + stmtBoxH + 2;
  doc.setDrawColor(...COLOR_BORDER);
  doc.setFillColor(...COLOR_SURFACE);
  doc.setLineWidth(0.3);
  doc.rect(fotoX, fotoY, fotoW, fotoH, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.8);
  doc.setTextColor(...COLOR_MUTED);
  doc.text("PAS FOTO", PAGE_CENTER, fotoY + fotoH / 2 - 0.8, {
    align: "center",
  });
  doc.text("3 x 4", PAGE_CENTER, fotoY + fotoH / 2 + 3.2, {
    align: "center",
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(...COLOR_DARK);

  // Kiri: Petugas / Guru Pendaftar
  doc.text("Petugas / Guru Penginput,", 45, ttdLabelY, { align: "center" });
  doc.text(
    prefilled
      ? cleanVal(student.penanggungJawabName, "Panitia SPMB")
      : "(............................................)",
    45,
    ttdLabelY + ttdLineOffset,
    { align: "center", maxWidth: 66 }
  );

  // Kanan: Orang Tua / Wali Murid
  doc.text(`Dawuhan, ${dateDisplay}`, 168, ttdLabelY - 3.6, {
    align: "center",
  });
  doc.text("Orang Tua / Wali Calon Murid,", 168, ttdLabelY, {
    align: "center",
  });
  doc.text(
    prefilled
      ? `( ${student.namaAyah} / ${student.namaIbu} )`
      : "(............................................)",
    168,
    ttdLabelY + ttdLineOffset,
    { align: "center", maxWidth: 66 }
  );

  // Footer tipis tepat di atas garis margin bawah (320 mm)
  doc.setFont("helvetica", "italic");
  doc.setFontSize(6.8);
  doc.setTextColor(...COLOR_MUTED);
  doc.text(
    `Formulir Resmi SPMB ${settings.namaMadrasah} — Dicetak pada ukuran F4 (215 x 330 mm)`,
    PAGE_CENTER,
    PAGE_BOTTOM_LIMIT - 1,
    { align: "center" }
  );
}

/**
 * Membangun dokumen jsPDF Formulir SPMB Kosong 1 halaman F4 (margin 1 cm).
 */
export function buildBlankFormulirSpmbDoc(
  settings: MadrasahSettingsData = DEFAULT_MADRASAH_SETTINGS,
  options?: { waveLabel?: string }
): jsPDF {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: F4_FORMAT,
  });

  renderSinglePageFormulir(doc, null, settings, {
    waveLabel: options?.waveLabel,
    isFirstDocument: true,
  });

  return doc;
}

/**
 * Menghasilkan & mengunduh PDF Formulir SPMB Kosong 1 halaman F4 (margin 1 cm)
 * lengkap format EMIS 4.0 & KK untuk diisi secara manual.
 */
export function downloadBlankFormulirSpmbPdf(
  settings: MadrasahSettingsData = DEFAULT_MADRASAH_SETTINGS,
  options?: { waveLabel?: string }
): void {
  const doc = buildBlankFormulirSpmbDoc(settings, options);
  const dateStamp = new Date().toISOString().slice(0, 10);
  doc.save(`Formulir_SPMB_Kosong_F4_${dateStamp}.pdf`);
}

/**
 * Membangun dokumen jsPDF Formulir SPMB 1 halaman F4 (margin 1 cm) per murid
 * yang otomatis terisi dari data calon murid.
 */
export function buildPrefilledFormulirSpmbDoc(
  students: PendaftarPdfFormData[],
  settings: MadrasahSettingsData = DEFAULT_MADRASAH_SETTINGS
): jsPDF {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: F4_FORMAT,
  });

  students.forEach((student, index) => {
    renderSinglePageFormulir(doc, student, settings, {
      isFirstDocument: index === 0,
    });
  });

  return doc;
}

/**
 * Menghasilkan & mengunduh PDF Formulir SPMB 1 halaman F4 (margin 1 cm)
 * yang otomatis terisi dari data calon murid yang diinput guru/panitia.
 */
export function downloadPrefilledFormulirSpmbPdf(
  students: PendaftarPdfFormData[],
  settings: MadrasahSettingsData = DEFAULT_MADRASAH_SETTINGS
): void {
  if (students.length === 0) {
    return;
  }

  const doc = buildPrefilledFormulirSpmbDoc(students, settings);

  if (students.length === 1) {
    const first = students[0];
    const safeName = first.namaLengkap
      .replace(/[^A-Za-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 35);
    doc.save(`Formulir_SPMB_${first.nomorPendaftaran}_${safeName}.pdf`);
    return;
  }

  const dateStamp = new Date().toISOString().slice(0, 10);
  doc.save(`Formulir_SPMB_Kolektif_${students.length}_Murid_${dateStamp}.pdf`);
}
