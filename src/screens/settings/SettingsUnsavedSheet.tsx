import Sheet from "../../components/ui/Sheet";

interface SettingsUnsavedSheetProps {
  open: boolean;
  saving: boolean;
  onCancel: () => void;
  onDiscard: () => void;
  onSave: () => void;
}

/**
 * Konfirmasi tiga pilihan saat meninggalkan Pengaturan dengan perubahan belum
 * disimpan (keputusan pemilik 2027-01-02). Navigasi SPA tidak memicu
 * `beforeunload`, jadi tanpa ini perubahan profil/tarif/AI hilang tanpa kabar.
 */
export default function SettingsUnsavedSheet({
  open, saving, onCancel, onDiscard, onSave,
}: SettingsUnsavedSheetProps) {
  return (
    <Sheet
      open={open}
      onClose={onCancel}
      title="Perubahan belum disimpan"
      ariaLabel="Perubahan belum disimpan"
      footer={
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onSave}
            disabled={saving}
            className="w-full rounded-xl bg-[var(--brand-solid)] px-4 py-3 text-sm font-bold text-[var(--on-strong)] transition-colors hover:bg-[var(--brand-solid-hover)] disabled:opacity-50"
          >
            {saving ? "Menyimpan..." : "Simpan & lanjut"}
          </button>
          <button
            type="button"
            onClick={onDiscard}
            disabled={saving}
            className="w-full rounded-xl border border-[var(--border-danger)] bg-[var(--bg-danger)] px-4 py-3 text-sm font-semibold text-[var(--ink-danger)] transition-colors disabled:opacity-50"
          >
            Buang perubahan & lanjut
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="w-full rounded-xl border border-[var(--border)] px-4 py-3 text-sm font-semibold text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-soft)] disabled:opacity-50"
          >
            Batal
          </button>
        </div>
      }
    >
      <p className="m-0 text-sm leading-relaxed text-[var(--text-muted)]">
        Ada perubahan di Pengaturan yang belum disimpan. Simpan dulu, buang perubahannya,
        atau tetap di halaman ini.
      </p>
    </Sheet>
  );
}
