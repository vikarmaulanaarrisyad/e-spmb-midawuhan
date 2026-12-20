"use client";

import * as React from "react";
import { AlertCircle, Loader2, Save } from "lucide-react";
import {
  createPanitiaUserAction,
  updatePanitiaUserAction,
} from "@/features/pengaturan/actions";
import type { UnlinkedGuruOption } from "@/features/pengaturan/repository";
import type { PanitiaUserListItem } from "@/features/pengaturan/service";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

export interface UserFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingItem: PanitiaUserListItem | null;
  roleOptions: Array<{ id: string; kode: string; nama: string }>;
  unlinkedGurus: UnlinkedGuruOption[];
  onSaved: (message: string) => void;
}

export function UserFormDialog({
  open,
  onOpenChange,
  editingItem,
  roleOptions,
  unlinkedGurus,
  onSaved,
}: UserFormDialogProps) {
  const isEditing = Boolean(editingItem);
  const isSuperadmin = editingItem?.role === "SUPERADMIN";

  const [selectedGuruId, setSelectedGuruId] = React.useState<string>("MANUAL");
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [rolePanitiaId, setRolePanitiaId] = React.useState("");
  const [isActive, setIsActive] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) {
      return;
    }
    setErrorMessage(null);
    setPassword("");

    if (editingItem) {
      setSelectedGuruId("MANUAL");
      setName(editingItem.name);
      setEmail(editingItem.email);
      setRolePanitiaId(editingItem.rolePanitiaId || roleOptions[0]?.id || "");
      setIsActive(editingItem.isActive);
    } else {
      setSelectedGuruId("MANUAL");
      setName("");
      setEmail("");
      setPassword("PanitiaSPMB2026!");
      setRolePanitiaId(roleOptions[0]?.id || "");
      setIsActive(true);
    }
  }, [open, editingItem, roleOptions]);

  const handleSelectGuru = (value: string) => {
    setSelectedGuruId(value);
    if (value === "MANUAL") {
      return;
    }
    const guru = unlinkedGurus.find((g) => g.id === value);
    if (guru) {
      setName(guru.namaLengkap);
      setEmail(guru.email);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const response = editingItem
        ? await updatePanitiaUserAction({
            id: editingItem.id,
            name,
            email,
            rolePanitiaId: isSuperadmin ? "" : rolePanitiaId,
            newPassword: password,
            isActive,
          })
        : await createPanitiaUserAction({
            guruId: selectedGuruId === "MANUAL" ? "" : selectedGuruId,
            name,
            email,
            password,
            rolePanitiaId,
            isActive,
          });

      if (!response.success || !response.data) {
        setErrorMessage(response.error ?? "Gagal menyimpan akun panitia.");
        return;
      }

      onSaved(
        editingItem
          ? `Akun "${response.data.name}" (${response.data.roleLabel}) berhasil diperbarui.`
          : `Akun baru "${response.data.name}" (${response.data.roleLabel}) berhasil dibuat.`
      );
      onOpenChange(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Akun & Role Panitia" : "Tambah Akun Panitia Baru"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Ubah jabatan role panitia, nama, email, atau reset kata sandi."
              : "Pilih dari Master Data Guru atau input manual untuk membuat akun login panitia."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {!isEditing && unlinkedGurus.length > 0 && (
            <div className="space-y-1.5">
              <Label htmlFor="select-master-guru">
                Ambil dari Master Data Guru (Opsional)
              </Label>
              <Select value={selectedGuruId} onValueChange={handleSelectGuru}>
                <SelectTrigger id="select-master-guru" className="w-full bg-card">
                  <SelectValue placeholder="Pilih guru atau isi manual..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MANUAL">
                    -- Input Manual Tanpa Master Guru --
                  </SelectItem>
                  {unlinkedGurus.map((guru) => (
                    <SelectItem key={guru.id} value={guru.id}>
                      {guru.namaLengkap} ({guru.email})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="user-name">Nama Lengkap *</Label>
            <Input
              id="user-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Nama lengkap petugas"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="user-email">Email Login *</Label>
            <Input
              id="user-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="petugas@mibustanulhuda.sch.id"
              required
            />
          </div>

          {!isSuperadmin && (
            <div className="space-y-1.5">
              <Label htmlFor="user-role">Role / Jabatan Panitia *</Label>
              <Select value={rolePanitiaId} onValueChange={setRolePanitiaId}>
                <SelectTrigger id="user-role" className="w-full bg-card">
                  <SelectValue placeholder="Pilih role..." />
                </SelectTrigger>
                <SelectContent>
                  {roleOptions.map((roleItem) => (
                    <SelectItem key={roleItem.id} value={roleItem.id}>
                      {roleItem.nama}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="user-password">
              {isEditing
                ? "Kata Sandi Baru (kosongkan jika tidak diubah)"
                : "Kata Sandi Login *"}
            </Label>
            <Input
              id="user-password"
              type="text"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={
                isEditing ? "Minimal 8 karakter jika ingin ganti" : "Minimal 8 karakter"
              }
              required={!isEditing}
            />
          </div>

          {!isSuperadmin && (
            <div className="flex items-center justify-between rounded-lg border border-border bg-muted/40 px-3 py-2.5">
              <div className="space-y-0.5">
                <Label htmlFor="user-active" className="text-sm font-medium">
                  Akun Login Aktif
                </Label>
                <p className="text-xs text-muted-foreground">
                  Akun nonaktif langsung diblokir dari panel admin.
                </p>
              </div>
              <Switch
                id="user-active"
                checked={isActive}
                onCheckedChange={setIsActive}
              />
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Batal
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              <span>{isEditing ? "Simpan Perubahan" : "Buat Akun"}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
