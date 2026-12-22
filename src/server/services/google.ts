import { translate, type Key, type Lang } from "@/lib/i18n";
import { messages } from "@/lib/lang";
import { fromLocal } from "@/lib/time";
import * as google from "../data/google";
import * as api from "../data/google-api";
import { insertSyncLogs } from "../data/logs";
import type { classes } from "../data/schema";
import { fillSchedules } from "./schedule";

export { countPending } from "../data/google";
export { authUrl } from "../data/google-api";

export async function connect(userId: number, current: string | null, code: string, redirectUri: string, change: boolean, lang: Lang) {
  const { refreshToken, email } = await api.exchangeCode(code, redirectUri);
  if (current && !change && email !== current) throw new api.MeetError("meet_otherAccount");
  if (email !== current) await google.switchGoogleAccount(userId, email);
  await google.setToken(userId, api.encrypt(JSON.stringify({ refreshToken, lang })));
}

export async function disconnect(userId: number) {
  const stored = await google.getToken(userId);
  await google.setToken(userId, null);
  if (stored) await api.revoke(JSON.parse(api.decrypt(stored)).refreshToken).catch(() => {});
}

// `lang` is the language in use when the account was connected: the job has no browser to ask.
async function access(userId: number) {
  const stored = await google.getToken(userId);
  if (!stored) throw new api.MeetError("meet_expired");
  let saved: { refreshToken: string; lang: Lang };
  try {
    saved = JSON.parse(api.decrypt(stored));
    return { accessToken: await api.refreshAccess(saved.refreshToken), lang: saved.lang };
  } catch (e) {
    if (e instanceof api.MeetError && e.key !== "meet_expired") throw e;
    // Revoked in Google, or the client secret changed: only connecting again helps
    await google.setToken(userId, null);
    throw new api.MeetError("meet_expired");
  }
}

// The answer for the screen: the Meet link or an error message
export async function createMeet(userId: number, id: string, draft: api.Draft, changed: boolean): Promise<{ link?: string; error?: Key }> {
  try {
    return { link: await api.createMeeting((await access(userId)).accessToken, id, draft, changed) };
  } catch (e) {
    if (e instanceof api.MeetError) return { error: e.key };
    throw e;
  }
}

export async function createMeeting(userId: number, id: string, draft: api.Draft, changed: boolean) {
  const result = await createMeet(userId, id, draft, changed);
  if (result.link) await google.insertMeeting({ userId, googleEventId: id, meetUrl: result.link, title: draft.title, startsAt: fromLocal(draft.start.slice(0, 16)), endsAt: fromLocal(draft.end.slice(0, 16)), attendees: draft.emails });
  return result;
}

const BATCH = 25;
const PER_SECOND = 2; // Google refuses fast changes to one calendar

async function pendingSync(userId: number) {
  const [rows, deleted] = await Promise.all([google.classesOutOfSync(userId), google.listDeletions(userId)]);
  return [
    ...deleted.map((d) => ({ eventId: d.googleEventId, studentId: d.studentId, wanted: "", synced: "", name: "", email: "", oldEmail: "", start: d.startsAt?.toISOString() ?? "", end: "", notify: true })),
    ...rows.map(({ startsAt, minutes, ...r }) => ({
      ...r,
      oldEmail: r.synced?.split("|").pop() ?? "",
      start: startsAt.toISOString(),
      end: new Date(startsAt.getTime() + minutes * 60000).toISOString(),
      notify: startsAt > new Date() && r.synced !== r.wanted, // no email when only the Meet link is missing
    })),
  ];
}

// The job: sends the queue (classes that differ from Google, and deleted ones) in batches, one job per user at a time.
// The queue is read again after the lock is released, so a change made while another job was running is never left behind.
export async function syncUser(userId: number) {
  if (!(await google.getToken(userId))) return;
  const failed = new Set<string>();
  const noLink = new Set<string>(); // Google was still creating the link: the next job gets it
  const next = async () => (await pendingSync(userId)).filter((p) => !failed.has(p.eventId) && !(p.synced === p.wanted && noLink.has(p.eventId))).slice(0, BATCH);
  if (!(await next()).length) return;
  const { accessToken, lang } = await access(userId);
  const t = translate(messages[lang]);
  do {
    const ran = await google.withSyncLock(userId, async () => {
      const ops = await next();
      const done: ((typeof ops)[number] & { link?: string })[] = [];
      for (let i = 0; i < ops.length; i += PER_SECOND)
        await Promise.all([new Promise((r) => setTimeout(r, 1000)), ...ops.slice(i, i + PER_SECOND).map(async (p) => {
          const event = p.wanted ? { title: t("classWith", { name: p.name }), start: p.start, end: p.end, emails: p.email ? [p.email] : [] } : null;
          await api.syncEvent(accessToken, p.eventId, event, p.oldEmail, p.notify).then((link) => {
            done.push({ ...p, link });
            if (!link) noLink.add(p.eventId);
          }, () => failed.add(p.eventId));
        })]);
      const rows = ops.flatMap((p) => {
        const key: Key = failed.has(p.eventId) ? "sync_error" : !p.wanted ? "sync_removed" : p.synced ? "sync_updated" : "sync_created";
        return p.studentId ? [{ studentId: p.studentId, text: JSON.stringify([key, { at: p.start }]) }] : [];
      });
      await Promise.all([
        done.length && google.clearDeletions(userId, done.map((d) => d.eventId)),
        done.length && google.setSynced(userId, done.map(({ eventId, wanted, link }) => ({ eventId, wanted, link }))),
        rows.length && insertSyncLogs(rows),
      ]);
    });
    if (!ran) return;
  } while ((await next()).length);
}

// Once a day: creates the classes of a new month and sends again what failed
export async function syncAll() {
  for (const { id } of await google.connectedUsers()) {
    await fillSchedules(id);
    await syncUser(id).catch((e) => console.error("Google sync failed", id, e));
  }
}

// Every deleted class must go through here, so its event leaves Google too
export async function deleteEvents(userId: number, removed: (typeof classes.$inferSelect)[]) {
  if (removed.length) await google.insertDeletions(removed.map(({ googleEventId, studentId, startsAt }) => ({ googleEventId, userId, studentId, startsAt })));
}
