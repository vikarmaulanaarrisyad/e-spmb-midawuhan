"use client";

import * as React from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, CheckSquare, Loader2, Save } from "lucide-react";
import {
  createRolePanitiaAction,
  updateRolePanitiaAction,
} from "@/features/pengaturan/actions";
import {
  rolePanitiaFormSchema,
  type RolePanitiaFormInput,
} from "@/features/pengaturan/schema";
import type { RolePanitiaListItem } from "@/features/pengaturan/service";
import {
  DEFAULT_PANITIA_PERMISSIONS,
  PERMISSION_DEFINITIONS,
  PERMISSION_KEYS,
  TIM_INPUT_PERMISSIONS,
  VERIFIKATOR_PERMISSIONS,
  type PermissionKey,
} from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

export interface RoleFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingItem: RolePanitiaListItem | null;
  onSaved: (message: string) => void;
}

const CATEGORIES = ["Umum", "Pendaftaran & Verifikasi", "Administrasi"] as const;

function RoleFormBody({
  editingItem,
  onClose,
  onSaved,
}: {
  editingItem: RolePanitiaListItem | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const isEditing = Boolean(editingItem);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RolePanitiaFormInput>({
    resolver: zodResolver(rolePanitiaFormSchema),
    defaultValues: editingItem
      ? {
          nama: editingItem.nama,
          kode: editingItem.kode,
          deskripsi: editingItem.deskripsi ?? "",
          permissions: editingItem.permissions,
          isActive: editingItem.isActive,
        }
      : {
          nama: "",
          kode: "",
          deskripsi: "",
          permissions: [...DEFAULT_PANITIA_PERMISSIONS],
          isActive: true,
        },
  });

  const applyPreset = (keys: readonly PermissionKey[]) => {
    setValue("permissions", [...keys], { shouldValidate: true });
  };

  const onSubmit = async (values: RolePanitiaFormInput) => {
    setServerError(null);

    const response = editingItem
      ? await updateRolePanitiaAction({ ...values, id: editingItem.id })
      : await createRolePanitiaAction(values);

    if (!response.success || !response.data) {
      setServerError(response.error ?? "Gagal menyimpan role panitia.");
      return;
    }

    onSaved(
      editingItem
        ? `Role "${response.data.nama}" berhasil diperbarui.`
        : `Role baru "${response.data.nama}" berhasil dibuat.`
    );
    onClose();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {serverError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{serverError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="role-nama">Nama Role / Jabatan *</Label>
          <Input
            id="role-nama"
            placeholder="Contoh: Panitia 4 / Koordinator"
            {...register("nama")}
          />
          {errors.nama && (
            <p className="text-xs text-destructive">{errors.nama.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="role-kode">Kode Role (Opsional)</Label>
          <Input
            id="role-kode"
            placeholder="Otomatis dari nama jika kosong"
            disabled={editingItem?.isSystem}
            {...register("kode")}
          />
          {errors.kode && (
            <p className="text-xs text-destructive">{errors.kode.message}</p>
          )}
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="role-deskripsi">Deskripsi Tugas</Label>
          <Textarea
            id="role-deskripsi"
            rows={2}
            placeholder="Jelaskan tugas utama role kepanitiaan ini..."
            {...register("deskripsi")}
          />
        </div>
      </div>

      {/* Matriks Hak Akses */}
      <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-foreground">
              Matriks Hak Akses Menu &amp; Aksi *
            </p>
            <p className="text-xs text-muted-foreground">
              Centang fitur yang boleh diakses oleh pengguna dengan role ini.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 bg-card px-2 text-xs"
              onClick={() => applyPreset(PERMISSION_KEYS)}
            >
              <CheckSquare className="size-3.5 text-primary" />
              <span>Semua</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 bg-card px-2 text-xs"
              onClick={() => applyPreset(TIM_INPUT_PERMISSIONS)}
            >
              <span>Tim Input Guru</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 bg-card px-2 text-xs"
              onClick={() => applyPreset(VERIFIKATOR_PERMISSIONS)}
            >
              <span>Tim Verifikator</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 bg-card px-2 text-xs"
              onClick={() => applyPreset(DEFAULT_PANITIA_PERMISSIONS)}
            >
              <span>Standar Panitia</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 bg-card px-2 text-xs"
              onClick={() =>
                applyPreset(["DASHBOARD_VIEW", "PENDAFTAR_READ", "EXPORT_EXCEL"])
              }
            >
              <span>Pantau &amp; Export</span>
            </Button>
          </div>
        </div>

        {errors.permissions && (
          <p className="text-xs text-destructive">
            {errors.permissions.message}
          </p>
        )}

        <Controller
          name="permissions"
          control={control}
          render={({ field }) => {
            const currentPermissions = field.value ?? [];
            const togglePermission = (
              permKey: PermissionKey,
              checked: boolean
            ) => {
              const nextSet = new Set(currentPermissions);
              if (checked) {
                nextSet.add(permKey);
              } else {
                nextSet.delete(permKey);
              }
              field.onChange(Array.from(nextSet));
            };

            return (
              <div className="space-y-3">
                {CATEGORIES.map((category) => {
                  const items = PERMISSION_DEFINITIONS.filter(
                    (item) => item.category === category
                  );
                  return (
                    <div key={category} className="space-y-2">
                      <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                        {category}
                      </p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {items.map((perm) => {
                          const checked = currentPermissions.includes(perm.key);
                          return (
                            <label
                              key={perm.key}
                              htmlFor={`perm-${perm.key}`}
                              className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border bg-card p-2.5 transition-colors hover:bg-muted/40"
                            >
                              <Checkbox
                                id={`perm-${perm.key}`}
                                checked={checked}
                                onCheckedChange={(value) =>
                                  togglePermission(perm.key, value === true)
                                }
                              />
                              <div className="space-y-0.5">
                                <p className="text-xs font-semibold text-foreground">
                                  {perm.label}
                                </p>
                                <p className="text-[11px] leading-snug text-muted-foreground">
                                  {perm.description}
                                </p>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          }}
        />
      </div>

      <div className="flex items-center justify-between rounded-lg border border-border bg-muted/40 px-3 py-2.5">
        <div className="space-y-0.5">
          <Label htmlFor="role-active" className="text-sm font-medium">
            Status Role Aktif
          </Label>
          <p className="text-xs text-muted-foreground">
            Role nonaktif tidak dapat digunakan untuk akses menu admin.
          </p>
        </div>
        <Controller
          name="isActive"
          control={control}
          render={({ field }) => (
            <Switch
              id="role-active"
              checked={field.value}
              onCheckedChange={field.onChange}
            />
          )}
        />
      </div>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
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
          <span>{isEditing ? "Simpan Perubahan" : "Simpan Role"}</span>
        </Button>
      </DialogFooter>
    </form>
  );
}

export function RoleFormDialog({
  open,
  onOpenChange,
  editingItem,
  onSaved,
}: RoleFormDialogProps) {
  const isEditing = Boolean(editingItem);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Role & Hak Akses" : "Buat Role Panitia Baru"}
          </DialogTitle>
          <DialogDescription>
            Tentukan nama jabatan (misal Ketua, Sekretaris, Bendahara, Panitia 1,
            Panitia 4, Anggota) beserta centang menu dan aksi yang diizinkan.
          </DialogDescription>
        </DialogHeader>

        {open && (
          <RoleFormBody
            key={editingItem?.id ?? "new"}
            editingItem={editingItem}
            onClose={() => onOpenChange(false)}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
