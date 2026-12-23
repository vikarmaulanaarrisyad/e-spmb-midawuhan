"use client";

import * as React from "react";
import {
  Check,
  DoorOpen,
  Loader2,
  MapPin,
  Search,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import {
  autoAssignPengawasRuangAction,
  saveRuangTesPengawasAction,
} from "@/features/diterima/actions";
import type {
  RuangTesBreakdownItem,
  RuangTesGuruOptionRecord,
} from "@/features/diterima/repository";
import { cn } from "@/lib/utils";
import {
  swalClose,
  swalError,
  swalLoading,
  swalSuccess,
  swalToast,
} from "@/lib/swal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export interface RuangTesPengawasDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialRoomName?: string | null;
  ruangBreakdown: RuangTesBreakdownItem[];
  guruOptions: RuangTesGuruOptionRecord[];
  defaultJadwal?: string;
  onSaved: () => Promise<void>;
}

interface SelectedPengawasDraft {
  guruId: string;
  peran: string;
}

function RuangTesPengawasBody({
  defaultTarget,
  ruangBreakdown,
  guruOptions,
  defaultJadwal,
  onClose,
  onSaved,
}: {
  defaultTarget: string;
  ruangBreakdown: RuangTesBreakdownItem[];
  guruOptions: RuangTesGuruOptionRecord[];
  defaultJadwal: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const initialMeta = ruangBreakdown.find((r) => r.nama === defaultTarget);

  const [selectedRoom, setSelectedRoom] = React.useState(defaultTarget);
  const [customRoomName, setCustomRoomName] = React.useState(defaultTarget);
  const [lokasiRuang, setLokasiRuang] = React.useState(
    initialMeta?.lokasiRuang ?? ""
  );
  const [jadwalTes, setJadwalTes] = React.useState(
    initialMeta?.jadwalTes ?? defaultJadwal
  );
  const [catatan, setCatatan] = React.useState(initialMeta?.catatan ?? "");
  const [assignments, setAssignments] = React.useState<SelectedPengawasDraft[]>(
    () =>
      initialMeta
        ? initialMeta.pengawas.map((p) => ({
            guruId: p.guruId,
            peran: p.peran,
          }))
        : []
  );
  const [guruSearch, setGuruSearch] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);
  const [isAutoAssigning, setIsAutoAssigning] = React.useState(false);

  const loadRoomState = (roomName: string) => {
    const found = ruangBreakdown.find((r) => r.nama === roomName);
    setSelectedRoom(roomName);
    setCustomRoomName(roomName);
    setLokasiRuang(found?.lokasiRuang ?? "");
    setJadwalTes(found?.jadwalTes ?? defaultJadwal);
    setCatatan(found?.catatan ?? "");
    setAssignments(
      found
        ? found.pengawas.map((p) => ({
            guruId: p.guruId,
            peran: p.peran,
          }))
        : []
    );
  };

  const filteredGurus = React.useMemo(() => {
    const q = guruSearch.trim().toLowerCase();
    if (!q) return guruOptions;
    return guruOptions.filter(
      (g) =>
        g.namaLengkap.toLowerCase().includes(q) ||
        (g.nip ?? "").toLowerCase().includes(q) ||
        (g.jabatanSekolah ?? "").toLowerCase().includes(q)
    );
  }, [guruOptions, guruSearch]);

  const assignmentMap = React.useMemo(
    () => new Map(assignments.map((a) => [a.guruId, a.peran])),
    [assignments]
  );

  const toggleGuruSelection = (guruId: string) => {
    if (assignmentMap.has(guruId)) {
      setAssignments((prev) => prev.filter((item) => item.guruId !== guruId));
      return;
    }
    if (assignments.length >= 5) {
      swalToast("error", "Maksimal 5 guru penanggung jawab per ruang.");
      return;
    }
    const defaultPeran =
      assignments.length === 0 ? "Ketua Pengawas Ruang" : "Pengawas Ruang";
    setAssignments((prev) => [...prev, { guruId, peran: defaultPeran }]);
  };

  const updatePeranGuru = (guruId: string, peran: string) => {
    setAssignments((prev) =>
      prev.map((item) => (item.guruId === guruId ? { ...item, peran } : item))
    );
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const targetRoomName = customRoomName.trim() || selectedRoom.trim();
    if (!targetRoomName) {
      await swalError("Nama Ruang Wajib", "Masukkan nama ruang terlebih dahulu.");
      return;
    }

    setIsSaving(true);
    swalLoading(
      "Menyimpan Guru Penanggung Jawab...",
      `Menetapkan ${assignments.length} pengawas untuk ${targetRoomName}.`
    );
    try {
      const res = await saveRuangTesPengawasAction({
        ruangNama: targetRoomName,
        lokasiRuang,
        jadwalTes,
        catatan,
        assignments: assignments.map((a) => ({
          guruId: a.guruId,
          peran: a.peran.trim() || "Pengawas Ruang",
        })),
      });
      swalClose();

      if (!res.success || !res.data) {
        await swalError(
          "Gagal Menyimpan",
          res.error ?? "Gagal menyimpan guru penanggung jawab ruang."
        );
        return;
      }

      await onSaved();
      onClose();
      await swalSuccess(
        "Berhasil Disimpan!",
        `${res.data.ruangNama}: ${
          res.data.assignedCount > 0
            ? `${res.data.assignedCount} guru penanggung jawab ditetapkan.`
            : "daftar pengawas dikosongkan."
        }`
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleAutoAssign = async (overwriteExisting: boolean) => {
    setIsAutoAssigning(true);
    swalLoading(
      "Membagi Guru Pengawas Ruang...",
      "Menugaskan guru aktif dari Master Data Guru secara merata ke ruang tes."
    );
    try {
      const res = await autoAssignPengawasRuangAction({
        overwriteExisting,
        defaultPeran: "Pengawas Ruang",
        jadwalTes: jadwalTes || defaultJadwal,
      });
      swalClose();

      if (!res.success || !res.data) {
        await swalError(
          "Gagal Membagi Pengawas",
          res.error ?? "Gagal membagi pengawas ruang otomatis."
        );
        return;
      }

      await onSaved();
      onClose();
      await swalSuccess("Pembagian Pengawas Selesai!", res.data.message);
    } finally {
      setIsAutoAssigning(false);
    }
  };

  const roomsWithoutPengawas = ruangBreakdown.filter(
    (r) => r.pengawas.length === 0
  ).length;

  return (
    <>
      <div className="flex flex-col gap-2 rounded-xl border border-primary/25 bg-primary/5 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-xs">
          <p className="font-semibold text-primary">
            Bagi Pengawas Otomatis dari Master Guru ({guruOptions.length} guru
            aktif)
          </p>
          <p className="text-[11px] text-muted-foreground">
            {ruangBreakdown.length > 0
              ? `${ruangBreakdown.length - roomsWithoutPengawas} ruang sudah punya PJ • ${roomsWithoutPengawas} ruang belum ada PJ.`
              : "Bagi murid ke ruang tes terlebih dahulu untuk membuat ruang."}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-1.5">
          {roomsWithoutPengawas > 0 && (
            <Button
              type="button"
              size="sm"
              disabled={isAutoAssigning || isSaving}
              onClick={() => void handleAutoAssign(false)}
              className="gap-1.5"
            >
              {isAutoAssigning ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Sparkles className="size-3.5" />
              )}
              <span>Isi Ruang Kosong ({roomsWithoutPengawas})</span>
            </Button>
          )}
          {ruangBreakdown.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isAutoAssigning || isSaving}
              onClick={() => void handleAutoAssign(true)}
              className="gap-1.5 bg-card"
            >
              <Users className="size-3.5 text-primary" />
              <span>Acak Ulang Semua</span>
            </Button>
          )}
        </div>
      </div>

      {ruangBreakdown.length > 0 && (
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">
            Pilih Ruang yang Ingin Diatur
          </Label>
          <div className="flex flex-wrap gap-1.5">
            {ruangBreakdown.map((room) => {
              const isSelected = customRoomName.trim() === room.nama;
              const hasPj = room.pengawas.length > 0;
              return (
                <button
                  key={room.nama}
                  type="button"
                  onClick={() => loadRoomState(room.nama)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                    isSelected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-foreground hover:border-primary/40"
                  )}
                >
                  <DoorOpen className="size-3" />
                  <span>
                    {room.nama} ({room.total})
                  </span>
                  <Badge
                    variant={
                      isSelected ? "secondary" : hasPj ? "default" : "outline"
                    }
                    className="h-4 px-1 text-[10px]"
                  >
                    {hasPj ? `${room.pengawas.length} PJ` : "Belum PJ"}
                  </Badge>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="pj-room-name">Nama Ruang Tes *</Label>
            <Input
              id="pj-room-name"
              value={customRoomName}
              onChange={(e) => setCustomRoomName(e.target.value)}
              placeholder="Contoh: Ruang 01"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pj-lokasi-ruang" className="flex items-center gap-1">
              <MapPin className="size-3.5 text-primary" />
              <span>Lokasi / Kelas Fisik (Opsional)</span>
            </Label>
            <Input
              id="pj-lokasi-ruang"
              value={lokasiRuang}
              onChange={(e) => setLokasiRuang(e.target.value)}
              placeholder="Contoh: Gedung A Lt. 1 - R.1A"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="pj-jadwal-tes">Jadwal Tes Ruang Ini</Label>
          <Input
            id="pj-jadwal-tes"
            value={jadwalTes}
            onChange={(e) => setJadwalTes(e.target.value)}
            placeholder="Contoh: Sabtu, 18 Juli 2026 • 08.00 – 09.30 WIB"
          />
        </div>

        <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Label className="text-xs font-semibold">
              Pilih Guru Penanggung Jawab ({assignments.length}/5 dipilih)
            </Label>
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={guruSearch}
                onChange={(e) => setGuruSearch(e.target.value)}
                placeholder="Cari nama atau NIP guru..."
                className="h-8 bg-card pl-8 text-xs"
              />
            </div>
          </div>

          {guruOptions.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
              Belum ada guru aktif di Master Data Guru. Tambahkan guru terlebih
              dahulu di menu Master Data Guru.
            </div>
          ) : (
            <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
              {filteredGurus.map((guru) => {
                const picked = assignmentMap.has(guru.id);
                const currentPeran =
                  assignmentMap.get(guru.id) ?? "Pengawas Ruang";
                return (
                  <div
                    key={guru.id}
                    className={cn(
                      "flex flex-col gap-2 rounded-lg border px-3 py-2 text-xs transition-colors sm:flex-row sm:items-center sm:justify-between",
                      picked
                        ? "border-primary/40 bg-primary/5"
                        : "border-border bg-card"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => toggleGuruSelection(guru.id)}
                      className="flex flex-1 items-center gap-2.5 text-left"
                    >
                      <div
                        className={cn(
                          "flex size-4 shrink-0 items-center justify-center rounded border",
                          picked
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background"
                        )}
                      >
                        {picked && <Check className="size-3" />}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">
                          {guru.namaLengkap}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {guru.jabatanSekolah || "Guru Madrasah"}
                          {guru.nip ? ` • NIP. ${guru.nip}` : ""}
                        </p>
                      </div>
                    </button>

                    {picked && (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <Input
                          value={currentPeran}
                          onChange={(e) =>
                            updatePeranGuru(guru.id, e.target.value)
                          }
                          placeholder="Peran di ruang"
                          className="h-7 w-44 bg-card text-[11px]"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="pj-catatan">Catatan Ruang (Opsional)</Label>
          <Textarea
            id="pj-catatan"
            rows={2}
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            placeholder="Contoh: Siapkan lembar soal membaca & pensil cadangan."
          />
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" disabled={isSaving || isAutoAssigning}>
            {isSaving && <Loader2 className="size-4 animate-spin" />}
            <span>Simpan Guru Penanggung Jawab</span>
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}

/**
 * Dialog pengelolaan guru penanggung jawab / pengawas di setiap ruang tes akademik.
 */
export function RuangTesPengawasDialog({
  open,
  onOpenChange,
  initialRoomName,
  ruangBreakdown,
  guruOptions,
  defaultJadwal = "Sabtu, 18 Juli 2026 • 08.00 – 09.30 WIB",
  onSaved,
}: RuangTesPengawasDialogProps) {
  const defaultTarget =
    initialRoomName && initialRoomName.trim().length > 0
      ? initialRoomName
      : ruangBreakdown[0]?.nama ?? "Ruang 01";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserCheck className="size-5 text-primary" />
            <span>Pembagian Guru Penanggung Jawab / Pengawas Ruang</span>
          </DialogTitle>
          <DialogDescription>
            Tentukan guru dari Master Data Guru yang bertanggung jawab di setiap
            ruang tes akademik (otomatis tercantum pada Daftar Hadir &amp; Jadwal
            Pengawas).
          </DialogDescription>
        </DialogHeader>

        {open && (
          <RuangTesPengawasBody
            key={defaultTarget}
            defaultTarget={defaultTarget}
            ruangBreakdown={ruangBreakdown}
            guruOptions={guruOptions}
            defaultJadwal={defaultJadwal}
            onClose={() => onOpenChange(false)}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
