import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../../db/db";
import { MIN_PASS, generatePassphrase, passStrength } from "../../lib/passphrase";
import { passphraseStoredChip, readPassphraseStored } from "../../lib/backupPassphrase";
import { safeLocalStorage } from "../../lib/pwaInstall";
import { formatBytes, recoveryButtonEnabled, RESTORE_CONFIRM_WORD } from "../../lib/recoveryPresentation";
import { listDriveCheckpoints } from "../../lib/driveBackupCheckpoints";
import { downloadBlob } from "../../lib/download";
import { todayWIB } from "../../lib/format";
import { isDriveConfigured } from "./backupHandlers";
import { Section } from "./Section";
import StorageUsage from "./StorageUsage";
import PhotoMaintenance from "./PhotoMaintenance";
import ConfirmActionModal, { type ConfirmDialogState } from "./ConfirmActionModal";
import Toggle from "../../components/Toggle";
import BackupProgressBar from "../../components/BackupProgressBar";
import {
  BackupIcon, ChartIcon, CloudIcon, DownloadIcon, RefreshIcon, SearchIcon, UploadIcon,
} from "../../components/icons";
import type { JalurPemulihan } from "./useBackupSection";
import type { BackupHandlers } from "./backupHandlers";
import type { Settings } from "../../db/types";

/**
 * Bagian "Backup dan Restore" — blok terbesar di layar Pengaturan.
 *
 * Dua hal yang dijaga:
 * 1. **Tidak ada dialog duplikat** (G3-09) — hanya satu salinan tahap pemulihan
 *    dan dialog konfirmasi di bagian ini.
 * 2. **Restore tidak boleh terjadi tanpa keputusan sadar.** Setiap tombol Pulihkan
 *    (file maupun checkpoint Drive) membuka dialog yang menyebut sumber backup,
 *    jumlah data yang akan diganti, akibatnya, dan mewajibkan tutor mengetik
 *    `PULIHKAN` sebelum tombol aktif; sesudah itu PIN Keuangan tetap diminta.
 */
export interface BackupSectionProps {
  /** Bentuk `Settings` yang sedang terbuka (untuk `lastBackupAt`/`driveBackup`). */
  form: Settings;
  /** Jalur pemulihan: satu keadaan sibuk bersama + tahap + peringatan validasi. */
  jalur: JalurPemulihan;
  /** Pengubah jalur backup/restore (di luar komponen ini). */
  aksi: BackupHandlers;
  /** Kata sandi enkripsi backup — dipegang induk (`Settings.tsx`). */
  backupPass: string;
  /** Ubah kata sandi enkripsi (dipakai kolom isian + tombol "Generate"). */
  setBackupPass: (v: string) => void;
  /** Ajukan aksi yang butuh PIN Keuangan; restore Drive membawa `driveFileId`. */
  mintaPin: (
    aksi: "exportBackup" | "exportCsv" | "restore" | "backupDrive" | "restoreDrive",
    berkas?: File,
    driveFileId?: string,
  ) => void;
  /** Notifikasi ringan. */
  toast: {
    info: (m: string) => void;
    success: (m: string) => void;
    error: (m: string) => void;
  };
}

export default function BackupSection({
  form, jalur, aksi, backupPass, setBackupPass, mintaPin, toast,
}: BackupSectionProps) {
  const [showBackupPass, setShowBackupPass] = useState(false);
  const [driveAuto, setDriveAuto] = useState(() => {
    try { return localStorage.getItem("leskolui_drive_auto") === "1"; } catch { return false; }
  });
  const [relaySecret, setRelaySecret] = useState(() => {
    try { return localStorage.getItem("leskolui_relay_secret") || ""; } catch { return ""; }
  });
  /** Pratinjau berkas yang dipilih, supaya dialog bisa menyebut nama + ukurannya. */
  const [berkasTerpilih, setBerkasTerpilih] = useState<File | null>(null);

  /**
   * Dialog konfirmasi pemulihan dipegang bagian ini sendiri, bukan dititipkan ke
   * layar: dialognya hanya masuk akal bersama berkas/checkpoint yang dipilih di sini.
   */
  const [konfirmasi, setKonfirmasi] = useState<{ state: ConfirmDialogState; aksi: () => void } | null>(null);
  const ajukan = (state: ConfirmDialogState, lanjut: () => void) => setKonfirmasi({ state, aksi: lanjut });

  /** Ringkasan data yang AKAN diganti — supaya akibat restore terlihat sebelum dikonfirmasi. */
  const dataKini = useLiveQuery(async () => {
    const [students, sessions, reports, payments] = await Promise.all([
      db.students.count(), db.sessions.count(), db.reports.count(), db.payments.count(),
    ]);
    return { students, sessions, reports, payments };
  }, []);
  const ringkasanDataKini = dataKini
    ? `${dataKini.students} murid · ${dataKini.sessions} sesi · ${dataKini.reports} laporan · ${dataKini.payments} tagihan`
    : null;

  const jalurSibuk = jalur.busy;
  const backupBerjalan = jalurSibuk.busy
    && (jalurSibuk.running === "backupFile" || jalurSibuk.running === "backupDrive");
  const checkpointsDrive = listDriveCheckpoints(form.driveBackup);
  const driveSiap = isDriveConfigured();
  const siapPakai = backupPass.length >= MIN_PASS;
  const [sandiTersimpan, setSandiTersimpan] = useState(() => readPassphraseStored(safeLocalStorage()));
  const chipSandi = passphraseStoredChip(sandiTersimpan);

  const salinSandi = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("papan klip tidak tersedia di peramban ini");
      await navigator.clipboard.writeText(backupPass);
      toast.success("Kata sandi enkripsi disalin ✓ Tempel di tempat aman, lalu hapus dari papan klip.");
    } catch (e) {
      toast.error("Gagal menyalin: " + ((e as Error).message || "papan klip diblokir") + ". Tampilkan lalu salin manual.");
      setShowBackupPass(true);
    }
  };

  const unduhBerkasKunci = () => {
    const garis = [
      "LES KO LUI — BERKAS KUNCI BACKUP",
      "",
      `Dibuat: ${new Date().toLocaleString("id-ID", { dateStyle: "full", timeStyle: "short" })}`,
      `Kata sandi enkripsi: ${backupPass}`,
      "",
      "APA INI",
      "Kata sandi di atas dipakai untuk MEMBUKA berkas backup (.jles) aplikasi Les Ko Lui.",
      "Tanpa kata sandi ini, berkas backup TIDAK BISA dibuka — oleh siapa pun, termasuk aplikasi ini.",
      "",
      "YANG PERLU DILAKUKAN",
      "1. Simpan berkas ini di tempat yang aman, terpisah dari berkas backup-nya.",
      "2. Kalau backup disimpan di Google Drive, JANGAN simpan berkas ini di Drive yang sama.",
      "3. Jangan kirim berkas ini lewat WhatsApp atau email biasa.",
      "",
      "CATATAN",
      "Kata sandi ini tidak tersimpan di dalam aplikasi dan tidak bisa dipulihkan.",
      "Mengganti kata sandi berarti backup lama tetap memakai kata sandi yang lama.",
      "",
    ];
    const blob = new Blob([garis.join("\n")], { type: "text/plain;charset=utf-8" });
    downloadBlob(blob, `leskolui-berkas-kunci-${todayWIB()}.txt`);
    toast.success("Berkas kunci diunduh ✓ Simpan terpisah dari berkas backup.");
  };

  /** Dialog "apa yakin?" yang sama untuk semua jalur restore (wajib ketik PULIHKAN). */
  const konfirmasiRestore = (sumber: { label: string; detail?: string }, lanjut: () => void) => {
    ajukan({
      judul: "Yakin pulihkan data dari backup?",
      pesan: [
        `• Sumber backup: ${sumber.label}${sumber.detail ? ` — ${sumber.detail}` : ""}`,
        ...(ringkasanDataKini ? [`• Data di perangkat ini sekarang: ${ringkasanDataKini}.`] : []),
        "• PERINGATAN: semua data saat ini (murid, sesi, laporan, tagihan, pengeluaran, catatan, pengaturan, dan PIN) akan DIGANTI dengan isi backup.",
        "• Perubahan yang dibuat setelah backup dibuat akan hilang dari aplikasi.",
        "• Sebelum mengganti, aplikasi otomatis mengunduh berkas pre-restore (cadangan data lama) — simpan berkas itu bila perlu.",
        "• Tindakan ini tidak bisa dibatalkan setelah data ditimpa.",
      ],
      kata: RESTORE_CONFIRM_WORD,
      labelLanjut: "Pulihkan & ganti data",
      danger: true,
    }, lanjut);
  };

  return (
    <Section id="backup" title="Backup dan Restore" icon={<BackupIcon size={18} />}>
      <div className="pt-3 space-y-3">
        <StorageUsage />
        <PhotoMaintenance onToast={toast.info} />

        {/* Ringkasan keadaan backup & data saat ini */}
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-[var(--ink-strong)]">Ringkasan</p>
            <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-muted)]">
              {checkpointsDrive.length > 0 ? `${checkpointsDrive.length}/3 checkpoint Drive` : "Belum ada checkpoint Drive"}
            </span>
          </div>
          <p className="text-xs text-[var(--ink-muted)]">
            Backup terakhir:{" "}
            {form.lastBackupAt
              ? <b className="text-[var(--ink-strong)]">{new Date(form.lastBackupAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}</b>
              : <span>belum pernah backup</span>}
          </p>
          <p className="text-xs text-[var(--ink-muted)]">
            Data di perangkat ini: <b className="text-[var(--ink-strong)]">{ringkasanDataKini ?? "menghitung..."}</b>
          </p>
        </div>

        {/* Kata sandi bersama — dipakai semua backup & restore */}
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="set-backup-pass" className="label m-0">Kata Sandi Enkripsi</label>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={!siapPakai}
                title={siapPakai ? undefined : `Isi kata sandi minimal ${MIN_PASS} karakter dulu.`}
                onClick={() => void salinSandi()}
                className="min-h-[44px] rounded-lg bg-[var(--bg-subtle)] px-3 py-2 text-xs font-medium text-[var(--ink-strong)] disabled:opacity-50"
              >
                Salin
              </button>
              <button
                type="button"
                disabled={!siapPakai}
                title={siapPakai ? undefined : `Isi kata sandi minimal ${MIN_PASS} karakter dulu.`}
                onClick={unduhBerkasKunci}
                className="min-h-[44px] rounded-lg bg-[var(--bg-subtle)] px-3 py-2 text-xs font-medium text-[var(--ink-strong)] disabled:opacity-50"
              >
                Unduh berkas kunci
              </button>
            </div>
          </div>
          <div className="flex gap-2">
            <input
              id="set-backup-pass"
              className="input flex-1"
              type={showBackupPass ? "text" : "password"}
              value={backupPass}
              onChange={(e) => setBackupPass(e.target.value)}
              placeholder="Kata sandi backup & restore"
              autoComplete="new-password"
            />
            <button
              type="button"
              onClick={() => {
                setBackupPass(generatePassphrase(crypto.getRandomValues(new Uint8Array(6))));
                setShowBackupPass(true);
              }}
              className="min-h-[44px] text-xs px-3 py-2 rounded-xl bg-[var(--bg-subtle)] text-[var(--ink-strong)] font-medium flex-shrink-0"
            >
              Generate
            </button>
            <button
              type="button"
              onClick={() => setShowBackupPass((visible) => !visible)}
              className="min-h-[44px] text-xs px-3 py-2 rounded-xl bg-[var(--bg-subtle)] text-[var(--ink-strong)] font-medium flex-shrink-0"
            >
              {showBackupPass ? "Sembunyikan" : "Tampilkan"}
            </button>
          </div>
          {backupPass && showBackupPass && (
            <p className="text-xs text-[var(--ink-muted)] font-mono break-all">{backupPass}</p>
          )}
          {backupPass && (() => {
            const st = passStrength(backupPass);
            return (
              <div className="space-y-1">
                <div className="w-full bg-[var(--bg-subtle)] rounded-full h-1.5">
                  <div className="h-1.5 rounded-full transition-all" style={{ width: `${st.pct}%`, background: st.color }} />
                </div>
                <p className="text-xs font-medium" style={{ color: st.color }}>
                  Kekuatan: {st.label}
                  {backupPass.length < MIN_PASS && ` — minimal ${MIN_PASS} karakter (pakai "Generate" untuk kata sandi yang kuat)`}
                </p>
              </div>
            );
          })()}
          <p className="text-xs text-[var(--ink-muted)]">
            Dipakai untuk <b>backup &amp; restore</b> (File &amp; Drive). <b>Simpan baik-baik</b> — kata sandi ini tak tersimpan & wajib untuk membuka backup di HP lain.
          </p>
          <div className="space-y-1">
            <span
              role="status"
              className={`inline-block rounded-full px-2.5 py-1 text-xs font-medium ${
                chipSandi.tone === "warn"
                  ? "bg-[var(--bg-warn)] text-[var(--ink-warn)]"
                  : "bg-[var(--bg-subtle)] text-[var(--ink-strong)]"
              }`}
            >
              {chipSandi.text}
            </span>
            <p className="text-xs leading-relaxed text-[var(--ink-muted)]">{chipSandi.detail}</p>
          </div>
        </div>

        {/* Langkah 1 — Buat Backup */}
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 space-y-2.5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--ink-muted)]">Langkah 1</p>
            <p className="text-sm font-semibold text-[var(--ink-strong)]">Buat Backup</p>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              Salinan terenkripsi semua data. Backup baru tidak menghapus berkas backup lama di perangkat.
            </p>
          </div>
          <div className={`grid gap-2 ${driveSiap ? "sm:grid-cols-2" : ""}`}>
            <button
              type="button"
              disabled={!recoveryButtonEnabled(jalurSibuk, "backupFile")}
              title={jalurSibuk.busy ? "Tunggu jalur lain selesai dulu." : undefined}
              className="w-full min-h-[44px] py-2.5 rounded-xl bg-[var(--brand-solid)] text-[var(--on-strong)] text-sm font-semibold transition-colors disabled:opacity-60"
              onClick={() => {
                if (!backupPass || backupPass.length < MIN_PASS) { toast.info(`Isi Kata Sandi Enkripsi (min ${MIN_PASS} karakter) dulu!`); return; }
                mintaPin("exportBackup");
              }}>
              <DownloadIcon size={13} className="mr-1 inline align-[-2px]" /> Backup ke File
            </button>
            {driveSiap && (
              <button
                type="button"
                disabled={!recoveryButtonEnabled(jalurSibuk, "backupDrive")}
                title={jalurSibuk.busy ? "Tunggu jalur lain selesai dulu." : undefined}
                className="w-full min-h-[44px] py-2.5 rounded-xl bg-[var(--bg-success-strong)] text-[var(--on-strong)] text-sm font-semibold transition-colors disabled:opacity-60"
                onClick={() => {
                  if (!backupPass || backupPass.length < MIN_PASS) { toast.info(`Isi Kata Sandi Enkripsi (min ${MIN_PASS} karakter) dulu!`); return; }
                  mintaPin("backupDrive");
                }}>
                <CloudIcon size={13} className="mr-1 inline align-[-2px]" /><UploadIcon size={13} className="mr-1 inline align-[-2px]" /> Backup ke Drive
              </button>
            )}
          </div>
          <button
            type="button"
            className="w-full min-h-[44px] py-2 rounded-xl bg-[var(--bg-subtle)] text-[var(--ink-brand)] text-sm font-medium transition-colors"
            onClick={() => mintaPin("exportCsv")}>
            <ChartIcon size={13} className="mr-1 inline align-[-2px]" /> Ekspor data ke CSV (terbaca)
          </button>
          <p className="text-xs text-[var(--ink-muted)]">
            CSV terbaca tanpa app (cadangan tambahan, tidak terenkripsi). Backup .jles tetap utama.
          </p>

          {driveSiap && (
            <div className="space-y-2 border-t border-[var(--border)] pt-2.5">
              <p className="text-xs font-semibold text-[var(--ink-strong)]">Google Drive</p>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <Toggle
                  checked={driveAuto}
                  onChange={(v) => {
                    setDriveAuto(v);
                    aksi.toggleDriveAuto(v);
                    setSandiTersimpan(readPassphraseStored(safeLocalStorage()));
                  }}
                  label="Auto backup Drive mingguan"
                />
                <span className="text-xs font-medium text-[var(--ink-strong)]">Auto backup mingguan (1-tap dari reminder)</span>
              </label>
              {driveAuto && (
                <p className="text-xs text-[var(--ink-warn)] bg-[var(--bg-warn)] rounded-lg px-2 py-1.5">
                  Kata sandi enkripsi disimpan di perangkat ini agar backup bisa 1-tap — pastikan layar HP terkunci (PIN/biometrik). Tetap simpan salinannya untuk restore di HP lain.
                </p>
              )}
              <div className="space-y-1.5 pt-1">
                <label htmlFor="set-relay-secret" className="label">Backup senyap (relay, lanjutan)</label>
                <input
                  id="set-relay-secret"
                  className="input font-mono text-xs"
                  type="password"
                  placeholder="Secret relay (BACKUP_API_SECRET)"
                  value={relaySecret}
                  onChange={(e) => { setRelaySecret(e.target.value); aksi.saveRelaySecret(e.target.value); }}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={jalur.relayBusy || !relaySecret}
                    onClick={() => void aksi.doTestRelay()}
                    className="inline-flex min-h-[44px] items-center text-xs px-3 py-1.5 rounded-xl bg-[var(--bg-success)] text-[var(--ink-success)] font-medium disabled:opacity-50">
                    {jalur.relayBusy ? "Menguji..." : "Tes relay"}
                  </button>
                  <button
                    type="button"
                    disabled={jalur.relayBusy || (!relaySecret && !driveAuto)}
                    onClick={() => {
                      aksi.putuskanRelay();
                      setRelaySecret("");
                      setDriveAuto(false);
                      setSandiTersimpan(readPassphraseStored(safeLocalStorage()));
                    }}
                    className="inline-flex min-h-[44px] items-center text-xs px-3 py-1.5 rounded-xl border border-[var(--border-danger)] bg-[var(--surface-strong)] text-[var(--ink-danger)] font-medium disabled:opacity-50">
                    Putuskan relay
                  </button>
                  <span className="text-xs text-[var(--ink-muted)]">{relaySecret ? "Aktif — backup tanpa popup" : "Nonaktif (pakai 1-tap)"}</span>
                </div>
                <p className="text-xs text-[var(--ink-warn)] bg-[var(--bg-warn)] rounded-lg px-2 py-1.5">
                  Secret relay disimpan di localStorage perangkat ini — siapa pun yang memegang perangkat tanpa terkunci bisa memakainya.
                  Tekan <b>Putuskan relay</b> untuk menghapusnya (beserta auto backup dan kata sandi tersimpan). Izin Google tidak dicabut otomatis; cabut di myaccount.google.com bila perlu.
                </p>
                <p className="text-xs text-[var(--ink-muted)]">Butuh setup server 1x. Lihat docs/02-PANDUAN-BACKUP-DRIVE-SENYAP.md.</p>
              </div>
            </div>
          )}
          {!driveSiap && (
            <p className="text-xs text-[var(--ink-muted)] border-t border-[var(--border)] pt-2">
              Backup Google Drive belum aktif di perangkat ini.
            </p>
          )}
        </div>

        {/* Langkah 2 — Pulihkan Data (menimpa data saat ini) */}
        <div className="rounded-xl border-2 border-[var(--border-danger)] bg-[var(--surface)] p-3 space-y-2.5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--ink-danger)]">Langkah 2</p>
            <p className="text-sm font-semibold text-[var(--ink-danger)]">Pulihkan Data Backup</p>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink-danger)]">
              <b>Perhatian:</b> memulihkan backup akan <b>MENGGANTI seluruh data saat ini</b> dengan isi backup.
              Perubahan yang dibuat setelah backup dibuat akan hilang. Aplikasi otomatis mengunduh berkas
              <b> pre-restore</b> (cadangan data lama) sebelum mengganti. Setiap pemulihan meminta Anda
              mengetik <b className="font-mono">{RESTORE_CONFIRM_WORD}</b> dan memasukkan PIN Keuangan.
            </p>
          </div>

          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-strong)] p-3 space-y-2">
            <p className="text-xs font-semibold text-[var(--ink-strong)]">Dari File (.jles)</p>
            <label htmlFor="set-restore-file" className="label">Pilih berkas backup</label>
            <input
              id="set-restore-file"
              type="file"
              accept=".jles"
              className="text-sm text-[var(--ink-muted)] w-full"
              onChange={(e) => setBerkasTerpilih(e.target.files?.[0] ?? null)}
            />
            {berkasTerpilih && (
              <p className="text-xs text-[var(--ink-muted)]">
                Berkas dipilih: <b className="text-[var(--ink-strong)]">{berkasTerpilih.name}</b> ({formatBytes(berkasTerpilih.size)})
              </p>
            )}
            <div className="grid gap-2">
              <button
                type="button"
                disabled={jalurSibuk.busy}
                className="w-full min-h-[44px] py-2 rounded-xl bg-[var(--bg-danger-strong)] text-[var(--on-strong)] text-sm font-semibold transition-colors disabled:opacity-60"
                onClick={() => {
                  if (!berkasTerpilih) { toast.info("Pilih file .jles dulu!"); return; }
                  if (!backupPass) { toast.info("Isi Kata Sandi Enkripsi dulu!"); return; }
                  konfirmasiRestore(
                    { label: berkasTerpilih.name, detail: formatBytes(berkasTerpilih.size) },
                    () => mintaPin("restore", berkasTerpilih ?? undefined),
                  );
                }}>
                <RefreshIcon size={13} className="mr-1 inline align-[-2px]" /> Restore dari File
              </button>
              <button
                type="button"
                disabled={jalurSibuk.busy}
                className="w-full min-h-[44px] py-2 rounded-xl bg-[var(--surface)] text-[var(--ink-brand)] text-sm font-medium border border-[var(--border)] transition-colors disabled:opacity-60"
                onClick={() => void aksi.cekBerkasBisaDibuka(berkasTerpilih ?? undefined)}>
                <SearchIcon size={13} className="mr-1 inline align-[-2px]" /> Cek file ini bisa dibuka
              </button>
            </div>
            <p className="text-xs text-[var(--ink-muted)]">
              <b>Kata Sandi Enkripsi</b> (di kolom atas), bukan PIN Keuangan, yang membuka file ini.
            </p>
          </div>

          {driveSiap && (
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-strong)] p-3 space-y-2">
              <p className="text-xs font-semibold text-[var(--ink-strong)]">Dari Google Drive</p>
              {checkpointsDrive.length > 0 ? (
                <div className="space-y-1.5" role="group" aria-label="Checkpoint backup Google Drive">
                  <p className="text-xs text-[var(--ink-muted)]">
                    Checkpoint tersimpan ({checkpointsDrive.length} dari 3) — pilih versi yang ingin dipulihkan:
                  </p>
                  <ul className="space-y-1.5">
                    {checkpointsDrive.map((cp, index) => {
                      const dibuat = new Date(cp.backupAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
                      return (
                        <li
                          key={cp.fileId}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[var(--ink-strong)]">
                              {dibuat}{index === 0 ? " · terbaru" : ""}
                            </p>
                            <p className="text-[11px] text-[var(--ink-muted)]">
                              {cp.sizeBytes !== undefined ? formatBytes(cp.sizeBytes) : "ukuran tidak tercatat"}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={jalurSibuk.busy}
                            aria-label={`Pulihkan checkpoint ${dibuat}`}
                            className="min-h-[36px] shrink-0 rounded-lg border border-[var(--border-danger)] bg-[var(--surface-strong)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-danger)] transition-colors disabled:opacity-60"
                            onClick={() => {
                              if (!backupPass) { toast.info("Isi Kata Sandi Enkripsi dulu!"); return; }
                              konfirmasiRestore(
                                {
                                  label: `checkpoint Google Drive ${dibuat}`,
                                  detail: cp.sizeBytes !== undefined ? formatBytes(cp.sizeBytes) : undefined,
                                },
                                () => mintaPin("restoreDrive", undefined, cp.fileId),
                              );
                            }}
                          >
                            Pulihkan
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={jalurSibuk.busy}
                  className="w-full min-h-[44px] py-2 rounded-xl bg-[var(--bg-danger-strong)] text-[var(--on-strong)] text-sm font-semibold transition-colors disabled:opacity-60"
                  onClick={() => {
                    if (!backupPass) { toast.info("Isi Kata Sandi Enkripsi dulu!"); return; }
                    konfirmasiRestore(
                      { label: "backup terbaru di Google Drive" },
                      () => mintaPin("restoreDrive"),
                    );
                  }}>
                  <CloudIcon size={13} className="mr-1 inline align-[-2px]" /><RefreshIcon size={13} className="mr-1 inline align-[-2px]" /> Cari &amp; pulihkan dari Drive
                </button>
              )}
              <button
                type="button"
                disabled={jalur.verifying || jalurSibuk.busy}
                className="w-full min-h-[44px] py-2 rounded-xl bg-[var(--surface)] text-[var(--ink-success)] text-sm font-medium border border-[var(--border-success)] transition-colors disabled:opacity-60"
                onClick={() => void aksi.doVerifyDrive()}>
                {jalur.verifying ? "Memverifikasi..." : <><SearchIcon size={13} className="mr-1 inline align-[-2px]" /> Verifikasi backup Drive</>}
              </button>
              <p className="text-xs text-[var(--ink-muted)]">
                Maksimal 3 checkpoint bergilir — backup Drive baru menghapus checkpoint tertua. Verifikasi tidak mengubah data.
              </p>
            </div>
          )}
        </div>

        {/* Progress & konfirmasi */}
        {jalurSibuk.busy && jalurSibuk.stepLabel && (
          backupBerjalan && jalur.backupProgress ? (
            <BackupProgressBar progress={jalur.backupProgress} label={jalurSibuk.stepLabel} />
          ) : (
            <p role="status" aria-live="polite" className="rounded-lg bg-[var(--brand-tint-strong)] px-2.5 py-2 text-xs font-medium text-[var(--ink-brand)]">
              {jalurSibuk.stepLabel} Jangan tutup halaman ini.
            </p>
          )
        )}

        {/* Peringatan validasi impor: impor TERTAHAN sampai tutor memutuskan. */}
        <ConfirmActionModal
          open={jalur.peringatan !== null}
          state={jalur.peringatan ? {
            judul: `Backup memiliki ${jalur.peringatan.length} peringatan validasi`,
            pesan: [
              "Sebagian isian backup tidak lolos pemeriksaan. Impor belum berjalan.",
              ...jalur.peringatan.slice(0, 8).map((p) => `• ${p}`),
            ],
            labelLanjut: "Lanjutkan impor",
            danger: true,
          } : null}
          onCancel={() => jalur.jembatanPeringatan.jawab(false)}
          onConfirm={() => jalur.jembatanPeringatan.jawab(true)}
        />

        {/* Konfirmasi pemulihan: wajib ketik PULIHKAN sebelum tombol aktif. */}
        <ConfirmActionModal
          open={konfirmasi !== null}
          state={konfirmasi?.state ?? null}
          busy={jalurSibuk.busy}
          onCancel={() => setKonfirmasi(null)}
          onConfirm={() => {
            const lanjut = konfirmasi?.aksi;
            setKonfirmasi(null);
            lanjut?.();
          }}
        />
      </div>
    </Section>
  );
}
