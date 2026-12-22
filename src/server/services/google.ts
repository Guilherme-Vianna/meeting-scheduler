import type { Draft, Meet } from "@/lib/google-meet";
import type { Key } from "@/lib/i18n";
import { fromLocal } from "@/lib/time";
import * as google from "../data/google";
import { insertSyncLogs } from "../data/logs";
import type { classes } from "../data/schema";

export { switchGoogleAccount } from "../data/google";

export async function pendingSync(userId: number) {
  const [rows, deleted] = await Promise.all([google.classesOutOfSync(userId), google.listDeletions(userId)]);
  return [
    ...deleted.map((d) => ({ eventId: d.googleEventId, studentId: d.studentId, wanted: "", synced: "", name: "", email: "", oldEmail: "", start: d.startsAt?.toISOString() ?? "", end: "", notify: true })),
    ...rows.map(({ startsAt, minutes, ...r }) => ({
      ...r,
      oldEmail: r.synced?.split("|").pop() ?? "",
      start: startsAt.toISOString(),
      end: new Date(startsAt.getTime() + minutes * 60000).toISOString(),
      notify: startsAt > new Date(),
    })),
  ];
}

export type SyncResult = { eventId: string; wanted: string; ok: boolean };

export async function saveSync(userId: number, results: SyncResult[]) {
  const pending = new Map((await pendingSync(userId)).map((p) => [p.eventId, p]));
  const rows = results.flatMap(({ eventId, wanted, ok }) => {
    const p = pending.get(eventId);
    if (!p?.studentId) return [];
    const key: Key = !ok ? "sync_error" : !wanted ? "sync_removed" : p.synced ? "sync_updated" : "sync_created";
    return [{ studentId: p.studentId, text: JSON.stringify([key, { at: p.start }]) }];
  });
  const done = results.filter((r) => r.ok);
  await Promise.all([
    google.clearDeletions(userId, done.map((d) => d.eventId)),
    ...done.map((d) => google.setSynced(userId, d.eventId, d.wanted)),
    rows.length && insertSyncLogs(rows),
  ]);
}

// Every deleted class must go through here, so its event leaves Google too
export async function deleteEvents(userId: number, removed: (typeof classes.$inferSelect)[]) {
  if (removed.length) await google.insertDeletions(removed.map(({ googleEventId, studentId, startsAt }) => ({ googleEventId, userId, studentId, startsAt })));
}

export const saveMeeting = (userId: number, { googleEventId, meetLink }: Meet, { title, start, end, emails }: Draft) =>
  google.insertMeeting({ userId, googleEventId, meetUrl: meetLink, title, startsAt: fromLocal(start.slice(0, 16)), endsAt: fromLocal(end.slice(0, 16)), attendees: emails });
