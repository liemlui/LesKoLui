import { useEffect, useMemo, useState } from "react";
import Modal from "../../components/Modal";
import { listScheduledBetween, cancelSessions } from "../../db/repos";
import type { Student } from "../../db/types";

/**
 * Pembatalan masal (keputusan pemilik 2026-12-11).
 *
 * Alasan fitur ini ada: jadwal berulang dibuat ~1 tahun ke depan. Saat tutor
 * liburan, membatalkan satu per satu setiap hari melelahkan. Dua jalur disediakan:
 * rentang tanggal (semua sesi terjadwal di rentang) dan pilih manual per kotak
 * centang, supaya kasus "hanya tanggal tertentu" tetap bisa.
 *
 * Pembatalan **menghapus baris** sesi terjadwal (bukan menandai `CANCELLED`),
 * sesuai keputusan yang sama. Sesi yang sudah masuk laporan tidak akan dihapus;
 * repositori melewatinya dan jumlah yang benar-benar dibatalkan dikembalikan.
 */

interface Props {
  onClose: () => void;
  onDone: (jumlah: number) => void;
  students: Student[];
  today: string;
}

function plusDays(ymd: string, days: number): string {
  const d = new Date(ymd + "T00:00:00");
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function BulkCancelModal({ onClose, onDone, students, today }: Props) {
  const [mulai, setMulai] = useState(today);
  const [selesai, setSelesai] = useState(plusDays(today, 30));
  const [rows, setRows] = useState<{ id: string; studentId: string; date: string; time?: string }[]>([]);
  const [dipilih, setDipilih] = useState<Set<string>>(new Set());
  const [memuat, setMemuat] = useState(false);
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  const namaMurid = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of students) map.set(s.id, s.name);
    return map;
  }, [students]);

  useEffect(() => {
    let batal = false;
    if (!mulai || !selesai || selesai < mulai) { setRows([]); setDipilih(new Set()); return; }
    setMemuat(true);
    listScheduledBetween(mulai, selesai)
      .then((hasil) => {
        if (batal) return;
        const urut = hasil
          .map((s) => ({ id: s.id, studentId: s.studentId, date: s.date, time: s.time }))
          .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? ""));
        setRows(urut);
        setDipilih(new Set(urut.map((r) => r.id)));
        setGalat(null);
      })
      .catch((e: unknown) => { if (!batal) setGalat(e instanceof Error ? e.message : String(e)); })
      .finally(() => { if (!batal) setMemuat(false); });
    return () => { batal = true; };
  }, [mulai, selesai]);

  const perMurid = useMemo(() => {
    const grup = new Map<string, typeof rows>();
    for (const r of rows) {
      const list = grup.get(r.studentId) ?? [];
      list.push(r);
      grup.set(r.studentId, list);
    }
    return [...grup.entries()];
  }, [rows]);

  const jumlah = dipilih.size;
  const semua = rows.length > 0 && jumlah === rows.length;

  const toggle = (id: string) => {
    setDipilih((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleMurid = (studentId: string) => {
    const ids = rows.filter((r) => r.studentId === studentId).map((r) => r.id);
    const semuaTerpilih = ids.every((id) => dipilih.has(id));
    setDipilih((prev) => {
      const next = new Set(prev);
      for (const id of ids) { if (semuaTerpilih) next.delete(id); else next.add(id); }
      return next;
    });
  };

  const jalankan = async () => {
    setMenyimpan(true);
    setGalat(null);
    try {
      const n = await cancelSessions([...dipilih]);
      onDone(n);
    } catch (e) {
      setGalat(e instanceof Error ? e.message : String(e));
      setMenyimpan(false);
    }
  };

  if (konfirmasi) {
    return (
      <Modal onClose={onClose} ariaLabel="Konfirmasi batalkan sesi">
        <div className="space-y-4">
          <h3 className="font-bold text-lg text-[var(--ink-strong)]">Batalkan {jumlah} sesi?</h3>
          <p className="text-sm text-[var(--ink-muted)]">
            Baris sesi terjadwal itu <b>dihapus dari jadwal</b> dan tidak masuk tagihan. Tidak ada
            riwayat yang disimpan untuk jadwal yang dibatalkan. Tindakan ini tidak bisa dikembalikan.
          </p>
          {galat && <p className="text-sm text-[var(--ink-danger)]" role="alert">{galat}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={() => setKonfirmasi(false)} disabled={menyimpan}
              className="flex-1 py-3 rounded-xl bg-[var(--bg-subtle)] text-[var(--ink-muted)] font-semibold text-sm">
              Kembali
            </button>
            <button type="button" onClick={() => void jalankan()} disabled={menyimpan || jumlah === 0}
              className="flex-1 py-3 rounded-xl bg-[var(--bg-danger-strong)] text-[var(--on-strong)] font-bold text-sm disabled:opacity-50">
              {menyimpan ? "Membatalkan…" : `Ya, batalkan ${jumlah}`}
            </button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal onClose={onClose} ariaLabel="Batalkan sesi masal">
      <div className="space-y-4">
        <div>
          <h3 className="font-bold text-lg text-[var(--ink-strong)]">Batalkan sesi masal</h3>
          <p className="text-xs text-[var(--ink-muted)] mt-1">
            Pilih rentang tanggal, lalu centang sesi yang ingin dibatalkan. Cocok untuk liburan.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs text-[var(--ink-muted)]">
            Dari
            <input type="date" value={mulai} onChange={(e) => setMulai(e.target.value)}
              className="input mt-1 w-full" aria-label="Tanggal mulai" />
          </label>
          <label className="text-xs text-[var(--ink-muted)]">
            Sampai
            <input type="date" value={selesai} onChange={(e) => setSelesai(e.target.value)}
              className="input mt-1 w-full" aria-label="Tanggal selesai" />
          </label>
        </div>

        {galat && <p className="text-sm text-[var(--ink-danger)]" role="alert">{galat}</p>}

        <div className="flex items-center justify-between text-xs">
          <span className="text-[var(--ink-muted)]">
            {memuat ? "Memuat…" : `${rows.length} sesi terjadwal · ${jumlah} dipilih`}
          </span>
          <button type="button" onClick={() => setDipilih(semua ? new Set() : new Set(rows.map((r) => r.id)))}
            className="font-semibold text-[var(--ink-brand)] underline underline-offset-2">
            {semua ? "Kosongkan" : "Pilih semua"}
          </button>
        </div>

        <div className="max-h-72 overflow-y-auto space-y-3">
          {!memuat && rows.length === 0 && (
            <p className="text-sm text-[var(--ink-muted)]">Tidak ada sesi terjadwal di rentang itu.</p>
          )}
          {perMurid.map(([studentId, list]) => (
            <div key={studentId}>
              <button type="button" onClick={() => toggleMurid(studentId)}
                className="text-xs font-bold text-[var(--ink-strong)] underline underline-offset-2">
                {namaMurid.get(studentId) ?? "Murid"}
              </button>
              <ul className="mt-1 space-y-1">
                {list.map((r) => (
                  <li key={r.id}>
                    <label className="flex items-center gap-2 text-sm text-[var(--ink-soft)]">
                      <input type="checkbox" checked={dipilih.has(r.id)} onChange={() => toggle(r.id)} />
                      {r.date}{r.time ? ` · ${r.time}` : ""}
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="flex gap-2">
          <button type="button" onClick={onClose}
            className="flex-1 py-3 rounded-xl bg-[var(--bg-subtle)] text-[var(--ink-muted)] font-semibold text-sm">
            Batal
          </button>
          <button type="button" disabled={jumlah === 0 || menyimpan} onClick={() => setKonfirmasi(true)}
            className="flex-1 py-3 rounded-xl bg-[var(--bg-danger-strong)] text-[var(--on-strong)] font-bold text-sm disabled:opacity-50">
            Batalkan {jumlah} sesi
          </button>
        </div>
      </div>
    </Modal>
  );
}
