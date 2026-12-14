/**
 * Cockpit mingguan Beranda — ringkasan pekerjaan satu minggu.
 *
 * Fungsi murni: tidak mengimpor Dexie, tidak memakai jam sistem, dan tidak
 * memuat nominal uang sama sekali (Beranda tidak menampilkan uang, ATURAN-AI
 * §4.1 B1). Status sesi dihitung apa adanya dari data yang sudah dimuat layar.
 */
import type { FollowUpItem, Session } from "../db/types";

export interface WeekOverviewCounts {
  scheduled: number;
  done: number;
  /** Batal termasuk sesi lama yang dipindahkan (RESCHEDULED) agar total tetap utuh. */
  cancelled: number;
  noShow: number;
}

export interface WeekOverview {
  counts: WeekOverviewCounts;
  totalSessions: number;
  /** Sesi DONE yang belum punya catatan singkat maupun narasi. */
  doneWithoutNotes: number;
  pendingFollowUps: number;
  decision: string;
}

type SessionLike = Pick<Session, "id" | "status" | "shortNote" | "narrative">;
type FollowUpLike = Pick<FollowUpItem, "id" | "completedAt">;

function hasNote(session: SessionLike): boolean {
  return Boolean(session.shortNote?.trim() || session.narrative?.trim());
}

export function buildWeekOverview(
  sessions: readonly SessionLike[],
  followUps: readonly FollowUpLike[],
): WeekOverview {
  const counts: WeekOverviewCounts = {
    scheduled: 0,
    done: 0,
    cancelled: 0,
    noShow: 0,
  };

  let doneWithoutNotes = 0;
  for (const session of sessions) {
    if (session.status === "SCHEDULED") counts.scheduled += 1;
    else if (session.status === "DONE") {
      counts.done += 1;
      if (!hasNote(session)) doneWithoutNotes += 1;
    } else if (session.status === "CANCELLED" || session.status === "RESCHEDULED") {
      counts.cancelled += 1;
    } else if (session.status === "NO_SHOW") {
      counts.noShow += 1;
    }
  }

  const totalSessions =
    counts.scheduled + counts.done + counts.cancelled + counts.noShow;
  const pendingFollowUps = followUps.filter((followUp) => !followUp.completedAt).length;

  let decision: string;
  if (totalSessions === 0 && pendingFollowUps === 0) {
    decision = "Belum ada sesi atau tindak lanjut minggu ini.";
  } else if (counts.scheduled === 0 && doneWithoutNotes === 0 && pendingFollowUps === 0) {
    decision = "Minggu ini beres: tidak ada pekerjaan yang menggantung.";
  } else {
    const parts: string[] = [];
    if (totalSessions > 0) {
      parts.push(
        `${totalSessions} sesi minggu ini: ${counts.done} selesai, ${counts.scheduled} terjadwal`,
      );
    }
    if (doneWithoutNotes > 0) parts.push(`${doneWithoutNotes} sesi selesai belum bercatatan`);
    if (pendingFollowUps > 0) parts.push(`${pendingFollowUps} tindak lanjut menggantung`);
    decision = `${parts.join("; ")}.`;
  }

  return {
    counts,
    totalSessions,
    doneWithoutNotes,
    pendingFollowUps,
    decision,
  };
}
