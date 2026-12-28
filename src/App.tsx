import { useEffect, lazy, Suspense, useState, useCallback } from "react";
import { createBrowserRouter, RouterProvider, Outlet, Navigate, useNavigate, useLocation } from "react-router-dom";
import BottomNav from "./components/BottomNav";
import { PwaPrompts } from "./components/PwaPrompts";
import PinResetInvite from "./components/PinResetInvite";
import ChangelogModal from "./components/ChangelogModal";
import { ErrorBoundary } from "./components/ErrorBoundary";
import Skeleton from "./components/Skeleton";
import { ToastProvider, useToastCtx } from "./components/ToastProvider";
import ToastContainer from "./components/Toast";
import BackupProgressBar from "./components/BackupProgressBar";
import { BackupIcon, CloudIcon, CloseIcon, OfflineIcon, ShieldIcon, WarningIcon } from "./components/icons";
import { isQuotaError, isStorageNearFull } from "./lib/storageGuard";
import { readLocalItem, writeLocalItem } from "./lib/safeStorage";
import type { BackupProgress } from "./lib/backup";
import { Z } from "./lib/zIndex";

// Lazy-load startup data after mount so the first paint only carries the app shell.
type AppDataModule = typeof import("./lib/appData");
let _appData: AppDataModule | undefined;
function appData(): Promise<AppDataModule> {
  return _appData ? Promise.resolve(_appData) : import("./lib/appData").then((m) => (_appData = m));
}

// Lazy-load route screens to keep shared data and feature code out of the entry chunk.
const Home = lazy(() => import("./screens/home/Home"));
const Students = lazy(() => import("./screens/Students"));
const StudentDetail = lazy(() => import("./screens/StudentDetail"));
const CaptureSession = lazy(() => import("./screens/CaptureSession"));
const MonthlyReport = lazy(() => import("./screens/MonthlyReport"));
const Payments = lazy(() => import("./screens/Payments"));
const Settings = lazy(() => import("./screens/Settings"));

const AUTO_BACKUP_KEY = "leskolui_last_auto_backup_prompt";
const AUTO_BACKUP_INTERVAL_DAYS = 7;
// Penolakan nag backup (audit L-02): pengguna menekan tombol tutup → jangan
// tawarkan lagi selama satu siklus mingguan. Pola "sampai" yang sama seperti
// `lib/pwaInstall.ts` (INSTALL_SNOOZE_KEY), bukan state React — supaya tahan reload.
const NAG_SNOOZE_KEY = "leskolui_nag_snooze_until";
const NAG_SNOOZE_DAYS = 7;
const STALE_BACKUP_DAYS = 14; // ambang peringatan keras "backup menua"
const DRIVE_AUTO_KEY = "leskolui_drive_auto";
const DRIVE_PASS_KEY = "leskolui_drive_pass";
const driveAutoOn = () => readLocalItem(DRIVE_AUTO_KEY) === "1" && !!import.meta.env.VITE_GOOGLE_CLIENT_ID;

function Layout() {
  const navigate = useNavigate();
  const [offline, setOffline] = useState(!navigator.onLine);
  const [backupPrompt, setBackupPrompt] = useState(false);
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveProgress, setDriveProgress] = useState<BackupProgress | null>(null);
  const [flash, setFlash] = useState("");
  const [storageWarn, setStorageWarn] = useState(false);
  const [staleBackup, setStaleBackup] = useState<{ days: number | null } | null>(null);

  // Offline indicator
  useEffect(() => {
    const on  = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener("online",  on);
    window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);

  // Backup otomatis mingguan — tanya user
  const checkAutoBackup = useCallback(() => {
    // Sudah ditutup pengguna → hormati sampai batas snooze lewat (audit L-02).
    const snoozeUntil = Number(readLocalItem(NAG_SNOOZE_KEY) || 0);
    if (Date.now() < snoozeUntil) return;
    const last = readLocalItem(AUTO_BACKUP_KEY);
    if (!last) { setBackupPrompt(true); return; }
    const daysSince = (Date.now() - Number(last)) / 86400000;
    if (daysSince >= AUTO_BACKUP_INTERVAL_DAYS) setBackupPrompt(true);
  }, []);

  // Backup 1-tap ke Drive dari prompt mingguan (passphrase tersimpan di perangkat)
  const doReminderDriveBackup = useCallback(async () => {
    const pass = readLocalItem(DRIVE_PASS_KEY) || "";
    if (pass.length < 8) { setBackupPrompt(false); navigate("/settings"); return; }
    setDriveBusy(true);
    setDriveProgress(null);
    try {
      const mod = await import("./lib/driveBackup");
      await mod.performDriveBackup(pass, (progress) => setDriveProgress(progress));
      writeLocalItem(AUTO_BACKUP_KEY, String(Date.now()));
      setBackupPrompt(false);
      setFlash("Backup ke Drive berhasil ✓");
    } catch (e) {
      setFlash("Backup Drive gagal: " + ((e as Error).message || "coba lagi di Pengaturan"));
    } finally {
      setDriveBusy(false);
      setDriveProgress(null);
    }
  }, [navigate]);

  // Prefetch modul Drive + GIS saat prompt muncul agar tap-nya responsif
  useEffect(() => {
    if (backupPrompt && driveAutoOn()) {
      import("./lib/driveBackup").then((m) => m.preloadDrive()).catch((e: unknown) => { console.warn("driveBackup preload failed:", e); });
    }
  }, [backupPrompt]);

  // Auto-dismiss flash
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(""), 3000);
    return () => clearTimeout(t);
  }, [flash]);

  // Peringatan kuota penyimpanan: cegah kehilangan data senyap di app offline-first.
  useEffect(() => {
    const onReject = (ev: PromiseRejectionEvent) => {
      if (isQuotaError(ev.reason)) { ev.preventDefault(); setStorageWarn(true); }
    };
    window.addEventListener("unhandledrejection", onReject);
    return () => window.removeEventListener("unhandledrejection", onReject);
  }, []);

  useEffect(() => {
    appData().then((r) => r.initSettings()).catch((e: unknown) => { console.warn("initSettings failed:", e); });    // Minta penyimpanan persisten (anti-eviction). persist() sering false sampai PWA
    // di-install — itu normal, jadi JANGAN warn di situ; cukup peringatkan kalau
    // penyimpanan sudah mendekati penuh.
    navigator.storage?.persist?.();
    isStorageNearFull().then((full) => { if (full) setStorageWarn(true); });

    // Check auto backup
    checkAutoBackup();

    // Backup senyap (relay) saat due — atau fallback peringatan "backup menua".
    void (async () => {
      const r = await appData();
      const students = await r.listStudents(true);
      if (students.length === 0) return; // app baru / kosong → jangan nag
      const s = await r.getSettings();
      const lastMs = s.lastBackupAt ? new Date(s.lastBackupAt).getTime() : 0;
      const due = !s.lastBackupAt || Date.now() - lastMs >= AUTO_BACKUP_INTERVAL_DAYS * 86400000;

      const mod = await import("./lib/driveBackup");
      if (mod.isRelayConfigured() && navigator.onLine) {
        const pass = readLocalItem(DRIVE_PASS_KEY) || "";
        if (!due) return;                       // relay aktif & masih segar → aman
        if (pass.length >= 8) {
          try {
            await mod.performDriveBackup(pass);  // SENYAP, tanpa popup
            writeLocalItem(AUTO_BACKUP_KEY, String(Date.now()));
            setBackupPrompt(false);
            setFlash("Backup otomatis ke Drive ✓");
            return;
          } catch { /* gagal → jatuh ke peringatan menua */ }
        }
      }

      // Fallback: peringatan keras kalau backup sudah lama / belum pernah.
      if (!s.lastBackupAt) { setStaleBackup({ days: null }); return; }
      const days = Math.floor((Date.now() - lastMs) / 86400000);
      if (days >= STALE_BACKUP_DAYS) setStaleBackup({ days });
    })().catch((e: unknown) => { console.warn("auto-backup/silent relay failed:", e); });

    // Perawatan penyimpanan: foto sesi >12 bulan diperkecil (BUKAN dihapus)
    // supaya backup tidak membengkak tiap tahun. Senyap, maksimal 1×/30 hari.
    void (async () => {
      try {
        const { runPhotoShrinkIfDue } = await import("./lib/photoMaintenance");
        const r = await runPhotoShrinkIfDue();
        if (r.ran && (r.shrunk > 0 || r.skippedFinalReport > 0)) {
          setFlash(
            `${r.shrunk} foto lama diperkecil · hemat ±${r.savedKB} KB`
              + (r.skippedFinalReport > 0 ? ` · ${r.skippedFinalReport} dilewati karena laporan final` : "")
              + " ✓",
          );
        }
      } catch (e) { console.warn("photo shrink failed:", e); }
    })();
  }, [checkAutoBackup]);

  // Ukur tinggi banner atas yang mengambang → `.app-shell` memberi ruang
  // setinggi itu sehingga judul halaman tidak tertutup (audit C-12).
  useEffect(() => {
    const root = document.documentElement;
    const el = document.querySelector<HTMLElement>("[data-top-banner]");
    if (!el) { root.style.removeProperty("--top-banner-h"); return; }
    const apply = () => root.style.setProperty("--top-banner-h", `${el.offsetHeight}px`);
    apply();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(apply) : null;
    observer?.observe(el);
    return () => { observer?.disconnect(); root.style.removeProperty("--top-banner-h"); };
  });

  // Ukur tinggi nag backup mingguan → `.app-shell` memberi ruang setinggi itu
  // sehingga elemen terbawah halaman tetap bisa dijangkau (audit L-02).
  // Tanpa dep array: query ulang setiap render, jadi saat nag muncul/hilang
  // nilainya ikut berubah (0px saat tidak tampil).
  useEffect(() => {
    const root = document.documentElement;
    const el = document.querySelector<HTMLElement>("[data-nag]");
    if (!el) { root.style.setProperty("--nag-h", "0px"); return; }
    const apply = () => root.style.setProperty("--nag-h", `${el.offsetHeight}px`);
    apply();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(apply) : null;
    observer?.observe(el);
    return () => { observer?.disconnect(); root.style.setProperty("--nag-h", "0px"); };
  });

  // Nag tidak boleh menutupi tugas inti: sembunyikan saat modal apa pun terbuka
  // (mis. modal Laporan bulanan) — semua modal memakai role="dialog" (Modal.tsx:62).
  const [dialogOpen, setDialogOpen] = useState(false);
  useEffect(() => {
    const sync = () => setDialogOpen(!!document.querySelector("[role='dialog']"));
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["role"] });
    return () => mo.disconnect();
  }, []);

  const location = useLocation();
  const onTaskScreen = location.pathname.startsWith("/capture");

  return (
    <ToastProvider>
    <ToastOverlay />
    {/* pb ekstra saat banner backup tampil — agar konten terbawah tetap bisa
        di-scroll keluar dari balik banner (banner+nav ≈ 150px) */}
    <div className="max-w-md mx-auto min-h-screen app-shell">
      {/* Offline banner */}
      {offline && (
        <div data-top-banner className={`fixed top-0 inset-x-0 ${Z.toast} px-4 pt-[max(env(safe-area-inset-top),0.5rem)]`}>
          <div className="max-w-md mx-auto bg-[var(--surface-inverse)] text-[var(--on-strong)] text-xs font-semibold px-4 py-2 rounded-xl flex items-center gap-2 shadow-lg dark:bg-[var(--surface-inverse)]">
            <OfflineIcon size={16} className="shrink-0" /> Offline — data tetap aman, perubahan disimpan lokal
          </div>
        </div>
      )}

      {/* Peringatan penyimpanan penuh — risiko kehilangan data (persistent, bisa ditutup) */}
      {storageWarn && (
        <div data-top-banner className={`fixed top-0 inset-x-0 ${Z.bannerTop} px-4 pt-[max(env(safe-area-inset-top),0.5rem)]`}>
          <div className="max-w-md mx-auto bg-[var(--bg-danger-strong)] text-[var(--on-strong)] text-xs font-semibold px-4 py-2.5 rounded-xl flex items-center gap-2 shadow-lg">
            <WarningIcon size={16} className="shrink-0" />
            <span className="flex-1">Penyimpanan hampir penuh — ekspor backup lalu hapus data/foto lama agar data baru tak gagal tersimpan.</span>
            <button onClick={() => setStorageWarn(false)} className="font-bold px-1" aria-label="Tutup peringatan"><CloseIcon size={16} /></button>
          </div>
        </div>
      )}

      {/* Peringatan backup menua — risiko kehilangan data bila HP hilang/rusak */}
      {staleBackup && !storageWarn && (
        <div data-top-banner className={`fixed top-0 inset-x-0 ${Z.banner} px-4 pt-[max(env(safe-area-inset-top),0.5rem)]`}>
          <div className="max-w-md mx-auto bg-[var(--bg-danger-strong)] text-[var(--on-strong)] text-xs font-semibold px-4 py-2.5 rounded-xl flex items-center gap-2 shadow-lg">
            <ShieldIcon size={16} className="shrink-0" />
            <span className="flex-1">
              {staleBackup.days === null
                ? "Datamu belum pernah di-backup. Lindungi dari kehilangan HP/kerusakan."
                : `Backup terakhir ${staleBackup.days} hari lalu. Segera backup agar datamu aman.`}
            </span>
            <button onClick={() => { setStaleBackup(null); navigate("/settings"); }} className="bg-[var(--surface-strong)]/20 px-2 py-1 rounded-lg font-bold">Backup</button>
            <button onClick={() => setStaleBackup(null)} className="font-bold px-1" aria-label="Tutup peringatan"><CloseIcon size={16} /></button>
          </div>
        </div>
      )}

      {/* Flash hasil aksi (mis. backup Drive) */}
      {flash && (
        <div className={`fixed inset-x-0 ${Z.flash} px-4`} style={{ bottom: "calc(var(--bottom-nav-h) + env(safe-area-inset-bottom) + 0.75rem + var(--task-bar-h, 0px))" }}>
          <div className="max-w-md mx-auto bg-[var(--surface-inverse)] text-[var(--on-strong)] text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg text-center" role="status" aria-live="polite">{flash}</div>
        </div>
      )}

      {/* Auto backup prompt — di BAWAH (atas bottom-nav), dan DI ATAS bar aksi
          tugas bila layar memilikinya (var --task-bar-h) agar tombol "Lanjut →"
          di wizard Catat Sesi tidak pernah tertutup (audit C-01).
          Hanya satu pengingat backup tampil pada satu waktu (audit C-12):
          banner "backup menua"/penyimpanan menang atas nag mingguan.
          z-[55]: di atas nav (z-50) tapi DI BAWAH semua modal (Modal z-60,
          Changelog z-90) — nag tidak boleh menghalangi tombol modal. */}
      {backupPrompt && !staleBackup && !storageWarn && !onTaskScreen && !dialogOpen && (
        <div data-nag className={`fixed inset-x-0 ${Z.nag} px-4`} style={{ bottom: "calc(var(--bottom-nav-h) + env(safe-area-inset-bottom) + 0.75rem + var(--task-bar-h, 0px))" }}>
          <div className="max-w-md mx-auto bg-[var(--bg-warn)] border border-[var(--border-warn)] rounded-2xl pl-4 pr-2 py-3 shadow-xl flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-start gap-2">
                <BackupIcon size={18} className="mt-0.5 shrink-0 text-[var(--ink-warn)]" />
                <div>
                  <p className="text-sm font-semibold text-[var(--ink-warn)]">Saatnya backup mingguan</p>
                  <p className="text-xs text-[var(--ink-warn)] mt-0.5">
                    {driveAutoOn() ? "Backup terenkripsi langsung ke Google Drive" : "Lindungi datamu dengan file backup terenkripsi"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <button
                  onClick={() => {
                    const remindTomorrow = Date.now() - (AUTO_BACKUP_INTERVAL_DAYS - 1) * 86400000;
                    writeLocalItem(AUTO_BACKUP_KEY, String(remindTomorrow));
                    setBackupPrompt(false);
                  }}
                  className="text-xs text-[var(--ink-warn)] px-2 py-1.5">Besok</button>
                {driveAutoOn() ? (
                  <button
                    disabled={driveBusy}
                    onClick={doReminderDriveBackup}
                    className="bg-[var(--bg-success-strong)] text-[var(--on-strong)] text-xs font-bold px-3 py-1.5 rounded-xl disabled:opacity-60 inline-flex items-center gap-1.5">
                    <CloudIcon size={14} />
                    {driveBusy ? "..." : "Backup ke Drive"}
                  </button>
                ) : (
                  <button
                    onClick={() => { writeLocalItem(AUTO_BACKUP_KEY, String(Date.now())); setBackupPrompt(false); navigate("/settings"); }}
                    className="bg-[var(--bg-warn-strong)] text-[var(--on-strong)] text-xs font-bold px-3 py-1.5 rounded-xl">Backup</button>
                )}
                {/* Tutup = tolak nag satu siklus mingguan (localStorage, tahan reload). */}
                <button
                  onClick={() => {
                    writeLocalItem(NAG_SNOOZE_KEY, String(Date.now() + NAG_SNOOZE_DAYS * 86400000));
                    setBackupPrompt(false);
                  }}
                  aria-label="Tutup pengingat backup"
                  className="h-11 w-11 shrink-0 inline-flex items-center justify-center rounded-xl text-[var(--ink-warn)] hover:bg-[var(--bg-warn)] transition-colors">
                  <CloseIcon size={16} />
                </button>
              </div>
            </div>
            {driveBusy && (
              <BackupProgressBar
                progress={driveProgress ?? { stage: "read", fraction: 0 }}
                label={driveProgress ? undefined : "Menyiapkan backup..."}
                compact
              />
            )}
          </div>
        </div>
      )}

      {/* G3-10 butir 3: sesudah reset, ajakan memasang PIN baru — bukan layar kosong tanpa
          penjelasan. Ditaruh di Layout, bukan di Beranda, karena reset bisa berakhir di rute
          mana pun dan ajakan ini harus terlihat di semuanya. */}
      <PinResetInvite />

      <Suspense fallback={<div className="p-4 space-y-4"><Skeleton variant="card" /><Skeleton variant="text" lines={4} /></div>}>
        {/* Batas galat per layar (keputusan pemilik 2026-12-11). Sebelum ini hanya ada
            satu batas untuk seluruh shell: satu layar gagal → seluruh aplikasi mati.
            `key` memakai pathname supaya berpindah layar otomatis memulihkan tampilan. */}
        <ErrorBoundary key={location.pathname} fallback={<ScreenErrorFallback />}>
          <Outlet />
        </ErrorBoundary>
      </Suspense>
      <BottomNav />
      <PwaPrompts />
      <ChangelogModal />
    </div>
    </ToastProvider>
  );
}

/** Reads toast state from context and renders the container. */
function ToastOverlay() {
  const { toasts, dismiss } = useToastCtx();
  return <ToastContainer toasts={toasts} onDismiss={dismiss} />;
}

/**
 * Tampilan pengganti bila SATU layar gagal dirender. Navigasi bawah tetap hidup
 * karena berada di luar batas galat ini; tombol ini hanya jalan pintas pulang.
 */
function ScreenErrorFallback() {
  const navigate = useNavigate();
  return (
    <div className="p-6 text-center space-y-3" role="alert">
      <p className="text-4xl">😵</p>
      <p className="text-lg font-bold text-[var(--ink-strong)]">Layar ini gagal dimuat</p>
      <p className="text-sm text-[var(--ink-muted)]">
        Data Anda tidak berubah. Layar lain tetap bisa dibuka lewat navigasi di bawah.
      </p>
      <button
        type="button"
        onClick={() => navigate("/")}
        className="mt-2 px-6 py-2.5 rounded-xl bg-[var(--brand-solid)] text-[var(--on-strong)] font-semibold text-sm transition-colors"
      >
        Kembali ke Beranda
      </button>
    </div>
  );
}

const router = createBrowserRouter([
  {
    // Batas galat global DI ATAS Layout: galat saat render/efek Layout sendiri
    // tertangkap di sini, bukan hanya isi return-nya. Batas galat per layar
    // tetap di dalam Layout supaya satu layar gagal tidak mematikan navigasi.
    element: (
      <ErrorBoundary>
        <Layout />
      </ErrorBoundary>
    ),
    children: [
      { path: "/", element: <Home /> },
      { path: "/students", element: <Students /> },
      { path: "/students/:id", element: <StudentDetail /> },
      { path: "/capture", element: <CaptureSession /> },
      { path: "/report", element: <MonthlyReport /> },
      { path: "/payments", element: <Payments /> },
      { path: "/settings", element: <Settings /> },
      { path: "*", element: <Navigate to="/" replace /> },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
