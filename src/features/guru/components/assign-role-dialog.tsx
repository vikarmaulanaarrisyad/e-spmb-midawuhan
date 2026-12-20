"use client";

import * as React from "react";
import { AlertCircle, Loader2, ShieldCheck } from "lucide-react";
import { assignGuruRoleAction } from "@/features/guru/actions";
import type { RoleOptionRecord } from "@/features/guru/repository";
import type {
  AssignGuruRoleResult,
  GuruListItem,
} from "@/features/guru/service";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface AssignRoleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedGurus: GuruListItem[];
  roleOptions: RoleOptionRecord[];
  onAssigned: (result: AssignGuruRoleResult) => void;
}

function AssignRoleBody({
  selectedGurus,
  roleOptions,
  onClose,
  onAssigned,
}: {
  selectedGurus: GuruListItem[];
  roleOptions: RoleOptionRecord[];
  onClose: () => void;
  onAssigned: (result: AssignGuruRoleResult) => void;
}) {
  const initialRoleId =
    selectedGurus.length === 1
      ? selectedGurus[0]?.account?.rolePanitiaId ?? roleOptions[0]?.id ?? ""
      : roleOptions[0]?.id ?? "";

  const [rolePanitiaId, setRolePanitiaId] = React.useState<string>(initialRoleId);
  const [defaultPassword, setDefaultPassword] =
    React.useState("PanitiaSPMB2026!");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const hasGuruWithoutAccount = selectedGurus.some((guru) => !guru.account);
  const selectedRoleMeta = roleOptions.find((r) => r.id === rolePanitiaId);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    if (!rolePanitiaId) {
      setErrorMessage("Pilih role panitia yang akan ditetapkan.");
      return;
    }

    if (hasGuruWithoutAccount && defaultPassword.trim().length < 8) {
      setErrorMessage(
        "Password awal minimal 8 karakter wajib diisi untuk guru yang belum punya akun."
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await assignGuruRoleAction({
        guruIds: selectedGurus.map((g) => g.id),
        rolePanitiaId,
        defaultPassword: defaultPassword.trim(),
      });

      if (!response.success || !response.data) {
        setErrorMessage(
          response.error ?? "Gagal menetapkan role panitia untuk guru terpilih."
        );
        return;
      }

      onAssigned(response.data);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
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

      <div className="space-y-1.5">
        <Label>Guru Terpilih ({selectedGurus.length})</Label>
        <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-border bg-muted/30 p-2.5">
          {selectedGurus.map((guru) => (
            <Badge key={guru.id} variant="secondary" className="text-xs">
              {guru.namaLengkap}
            </Badge>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="assign-role-select">Pilih Role / Jabatan *</Label>
        <Select
          value={rolePanitiaId}
          onValueChange={setRolePanitiaId}
          disabled={roleOptions.length === 0}
        >
          <SelectTrigger id="assign-role-select" className="w-full bg-card">
            <SelectValue
              placeholder={
                roleOptions.length === 0
                  ? "Belum ada role panitia aktif"
                  : "Pilih role panitia..."
              }
            />
          </SelectTrigger>
          <SelectContent>
            {roleOptions.map((roleItem) => (
              <SelectItem key={roleItem.id} value={roleItem.id}>
                {roleItem.nama}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {roleOptions.length === 0 && (
          <p className="text-xs text-destructive">
            Belum ada role panitia aktif. Buat atau aktifkan role di menu Role
            &amp; Akun Panitia terlebih dahulu.
          </p>
        )}
        {selectedRoleMeta?.deskripsi && (
          <p className="text-xs text-muted-foreground">
            {selectedRoleMeta.deskripsi}
          </p>
        )}
      </div>

      {hasGuruWithoutAccount && (
        <div className="space-y-1.5">
          <Label htmlFor="assign-default-password">
            Password Awal Login (untuk guru yang belum punya akun) *
          </Label>
          <Input
            id="assign-default-password"
            type="text"
            value={defaultPassword}
            onChange={(event) => setDefaultPassword(event.target.value)}
            placeholder="Minimal 8 karakter"
          />
          <p className="text-xs text-muted-foreground">
            Guru dapat login menggunakan email madrasah &amp; password awal ini.
          </p>
        </div>
      )}

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={isSubmitting}
        >
          Batal
        </Button>
        <Button
          type="submit"
          disabled={isSubmitting || roleOptions.length === 0}
        >
          {isSubmitting ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <ShieldCheck className="size-4" />
          )}
          <span>Simpan Penugasan Role</span>
        </Button>
      </DialogFooter>
    </form>
  );
}

export function AssignRoleDialog({
  open,
  onOpenChange,
  selectedGurus,
  roleOptions,
  onAssigned,
}: AssignRoleDialogProps) {
  const selectionKey = selectedGurus.map((g) => g.id).join(",");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Tetapkan Role Panitia SPMB</DialogTitle>
          <DialogDescription>
            Guru terpilih akan dibuatkan atau diperbarui akun login panitianya
            sesuai role jabatan yang dipilih.
          </DialogDescription>
        </DialogHeader>

        {open && (
          <AssignRoleBody
            key={selectionKey}
            selectedGurus={selectedGurus}
            roleOptions={roleOptions}
            onClose={() => onOpenChange(false)}
            onAssigned={onAssigned}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
