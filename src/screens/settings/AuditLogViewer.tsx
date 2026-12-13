import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { listAuditLog } from "../../db/repos";
import {
  auditActionLabel, auditAiDetail, auditTimeLabel, groupAuditByDay,
  maskAuditAiDetail, redactAuditMoney,
} from "../../lib/auditDisplay";
import { useMoneyVisible } from "../../hooks/useMoneyVisible";
import MoneyUnlockSheet from "../../components/ui/MoneyUnlockSheet";

/**
 * Penampil Riwayat Aktivitas (audit trail, L-1).
 *
 * Diekstrak dari `screens/Settings.tsx` (G3-09). Logika pengelompokan hari dan
 * labelnya sekarang hidup di `lib/auditDisplay.ts` supaya bisa dites tanpa DOM —
 * repo ini tidak memasang jsdom.
 *
 * Sejak 2026-12-14 nominal di sini mengikuti gerbang uang: saat uang terkunci,
 * angka 4+ digit diredaksi di tampilan; data audit di IndexedDB tidak diubah.
 * Setelah PIN dibuka, angka tampil apa adanya.
 */
export default function AuditLogViewer() {
  const entries = useLiveQuery(() => listAuditLog(50), []);
  const money = useMoneyVisible();
  const [askUnlock, setAskUnlock] = useState(false);

  if (!entries || entries.length === 0)
    return <p className="text-xs text-[var(--ink-muted)] pt-3">Belum ada aktivitas tercatat.</p>;

  // Kelompokkan per hari (audit V-14) — daftar panjang jadi mudah dipindai.
  const groups = groupAuditByDay(entries);

  return (
    <div className="pt-3">
      {!money.visible && (
        <div className="mb-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs leading-relaxed text-[var(--ink-muted)]">
          <span>Nominal di riwayat disamarkan. </span>
          {money.needsSetup ? (
            <span>Buat PIN Keuangan di bagian PIN untuk melihat nominal.</span>
          ) : (
            <button
              type="button"
              onClick={() => setAskUnlock(true)}
              className="font-semibold text-[var(--ink-brand)] underline"
            >
              Buka angka uang
            </button>
          )}
        </div>
      )}
      <div className="space-y-3 max-h-72 overflow-y-auto">
        {groups.map((g) => (
          <div key={g.key} className="space-y-1.5">
            <p className="sticky top-0 z-10 bg-[var(--surface-strong)]/95 py-0.5 text-xs font-bold uppercase tracking-wide text-[var(--ink-muted)]">
              {g.label}
            </p>
            {g.items.map((e) => {
              // G3-04: panggilan AI menyebut fitur dan biayanya. Datanya sudah lama
              // tersimpan di entri audit, tetapi belum pernah dibaca layar mana pun —
              // sehingga syarat "riwayat panggilan AI menampilkan waktu, fitur, dan
              // biaya" belum benar-benar terpenuhi sampai baris ini ada.
              const aiDetail = maskAuditAiDetail(auditAiDetail(e), money.visible);
              return (
                <div key={e.id} className="flex items-start justify-between gap-2 text-xs border-b border-[var(--border)] pb-1.5">
                  <div className="min-w-0">
                    <p className="font-medium text-[var(--ink-strong)]">{auditActionLabel(e.action)}</p>
                    {aiDetail && (
                      <p className="text-[var(--ink-accent)] font-semibold">{aiDetail}</p>
                    )}
                    {e.details && (
                      <p className="text-[var(--ink-muted)] truncate">
                        {redactAuditMoney(e.details, money.visible)}
                      </p>
                    )}
                  </div>
                  <span className="text-[var(--ink-muted)] flex-shrink-0">{auditTimeLabel(e.timestamp)}</span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <MoneyUnlockSheet open={askUnlock} onClose={() => setAskUnlock(false)} />
    </div>
  );
}
