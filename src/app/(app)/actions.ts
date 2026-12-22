"use server";

import { and, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { requireUser } from "@/lib/auth";
import { fillSchedules, findClassConflicts, findConflicts, log } from "@/lib/classes";
import { classes, db, googleDeletions, meetings, newEventId, students, syncLogs, users, type Status } from "@/lib/db";
import type { Draft, Meet } from "@/lib/google-meet";
import { pendingSync } from "@/lib/google-sync";
import type { Key, Lang } from "@/lib/i18n";
import { getI18n } from "@/lib/lang";
import { dayLabel, fromLocal, time, today } from "@/lib/time";

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const refresh = () => revalidatePath("/", "layout");

const futureRegular = (studentId: number) => and(eq(classes.studentId, studentId), eq(classes.status, "scheduled"), eq(classes.regular, true), isNull(classes.movedFrom), gt(classes.startsAt, new Date()));

export async function setLang(lang: Lang) {
  (await cookies()).set("lang", lang, { sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
  refresh();
}

async function own(id: number) {
  const user = await requireUser();
  const [row] = await db
    .select({ c: classes, s: students })
    .from(classes)
    .innerJoin(students, eq(students.id, classes.studentId))
    .where(and(eq(classes.id, id), eq(students.userId, user.id)));
  return row;
}

async function ownStudent(id: number) {
  const user = await requireUser();
  const [s] = await db.select().from(students).where(and(eq(students.id, id), eq(students.userId, user.id)));
  return s;
}

async function deleteEvents(userId: number, removed: (typeof classes.$inferSelect)[]) {
  if (removed.length) await db.insert(googleDeletions).values(removed.map(({ googleEventId, studentId, startsAt }) => ({ googleEventId, userId, studentId, startsAt }))).onConflictDoNothing();
}

const ownStudents = (userId: number) => db.select({ id: students.id }).from(students).where(eq(students.userId, userId));

// Another account's calendar starts empty: every class gets a new event there, and future Meet links, which belong to the old account, are dropped.
export async function saveGoogleAccount(googleEmail: string) {
  const user = await requireUser();
  if (googleEmail === user.googleEmail) return;
  await db.transaction(async (tx) => {
    await tx.update(users).set({ googleEmail }).where(eq(users.id, user.id));
    await tx.delete(googleDeletions).where(eq(googleDeletions.userId, user.id));
    await tx
      .update(classes)
      .set({ googleEventId: newEventId, googleSynced: null, meetLink: sql`case when ${classes.startsAt} > now() then null else ${classes.meetLink} end` })
      .where(inArray(classes.studentId, ownStudents(user.id)));
  });
  refresh();
}

export async function listSync() {
  return pendingSync((await requireUser()).id);
}

export async function saveSync(results: { eventId: string; wanted: string; ok: boolean }[]) {
  const { id } = await requireUser();
  const pending = new Map((await pendingSync(id)).map((p) => [p.eventId, p]));
  const rows = results.flatMap(({ eventId, wanted, ok }) => {
    const p = pending.get(eventId);
    if (!p?.studentId) return [];
    const key: Key = !ok ? "sync_error" : !wanted ? "sync_removed" : p.synced ? "sync_updated" : "sync_created";
    return [{ studentId: p.studentId, text: JSON.stringify([key, { at: p.start }]) }];
  });
  const done = results.filter((r) => r.ok);
  await Promise.all([
    db.delete(googleDeletions).where(and(eq(googleDeletions.userId, id), inArray(googleDeletions.googleEventId, done.map((d) => d.eventId)))),
    ...done.map((d) => db.update(classes).set({ googleSynced: d.wanted }).where(and(eq(classes.googleEventId, d.eventId), inArray(classes.studentId, ownStudents(id))))),
    rows.length && db.insert(syncLogs).values(rows),
  ]);
}

export async function setStatus(id: number, status: Status) {
  const { c, s } = await own(id);
  await db.update(classes).set({ status }).where(eq(classes.id, id));
  await log(s.id, `log_${status}`, { at: c.startsAt });
  refresh();
}

export async function saveLesson(form: FormData) {
  const { c, s } = await own(Number(form.get("id")));
  const done = form.has("done");
  await db
    .update(classes)
    .set({ subject: text(form, "subject"), topic: text(form, "topic"), ...(form.has("notes") && { notes: text(form, "notes") }), ...(done && { status: "done" as const }) })
    .where(eq(classes.id, c.id));
  await log(s.id, done ? "log_done" : "log_lesson", { at: c.startsAt });
  refresh();
}

export async function reschedule(form: FormData) {
  const { c, s } = await own(Number(form.get("id")));
  const startsAt = fromLocal(text(form, "at"));
  if (startsAt.getTime() === c.startsAt.getTime()) return [];
  if (!form.get("force")) {
    const conflicts = await findClassConflicts(s.userId, startsAt, c.minutes, c.id);
    if (conflicts.length) return conflicts;
  }
  const original = c.movedFrom ?? c.startsAt;
  await db.update(classes).set({ startsAt, movedFrom: original.getTime() === startsAt.getTime() ? null : original }).where(eq(classes.id, c.id));
  await log(s.id, "log_moved", { from: c.startsAt, to: startsAt });
  refresh();
  return [];
}

export async function addClass(form: FormData) {
  const s = await ownStudent(Number(form.get("studentId")));
  const makeupOf = Number(form.get("makeupOf")) || null;
  const startsAt = fromLocal(text(form, "at"));
  if (!form.get("force")) {
    const conflicts = await findClassConflicts(s.userId, startsAt, s.minutes);
    if (conflicts.length) return conflicts;
  }
  await db.insert(classes).values({ studentId: s.id, startsAt, minutes: s.minutes, regular: false, makeupOf });
  await log(s.id, makeupOf ? "log_makeupClass" : "log_extraClass", { at: startsAt });
  refresh();
  return [];
}

export async function saveClassMeet(id: number, meet: Meet) {
  const { c, s } = await own(id);
  await db.update(classes).set({ ...meet, googleSynced: c.googleSynced ?? "" }).where(eq(classes.id, c.id));
  if (c.googleEventId !== meet.googleEventId) await deleteEvents(s.userId, [c]);
  await log(s.id, "log_meet", { at: c.startsAt });
  refresh();
}

export async function saveMeeting({ googleEventId, meetLink }: Meet, { title, start, end, emails }: Draft) {
  const user = await requireUser();
  await db
    .insert(meetings)
    .values({ userId: user.id, googleEventId, meetUrl: meetLink, title, startsAt: fromLocal(start.slice(0, 16)), endsAt: fromLocal(end.slice(0, 16)), attendees: emails })
    .onConflictDoNothing();
}

export async function whatsappLink(id: number) {
  const { c, s } = await own(id);
  const { t, lang } = await getI18n();
  const message = t("whatsapp", { name: s.name.split(" ")[0], day: dayLabel(c.startsAt, lang), time: time(c.startsAt) });
  return `https://wa.me/${s.phone.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
}

export async function saveStudent(form: FormData) {
  const user = await requireUser();
  const id = Number(form.get("id"));
  const values = { name: text(form, "name"), email: text(form, "email"), phone: text(form, "phone") };
  if (id) {
    await db.update(students).set(values).where(and(eq(students.id, id), eq(students.userId, user.id)));
    await log(id, "log_updated");
  } else {
    const [s] = await db.insert(students).values({ ...values, userId: user.id }).returning();
    await log(s.id, "log_added");
  }
  refresh();
}

// Deactivating removes the future classes the weekly schedule can create again; ones with details, moved or extra stay hidden.
export async function setActive(id: number, active: boolean) {
  const s = await ownStudent(id);
  await db.update(students).set({ active, scheduledUntil: null }).where(eq(students.id, s.id));
  if (active) await fillSchedules(s.userId);
  else await deleteEvents(s.userId, await db.delete(classes).where(and(futureRegular(s.id), eq(classes.subject, ""), eq(classes.topic, ""), eq(classes.notes, ""), isNull(classes.meetLink))).returning());
  await log(s.id, active ? "log_activated" : "log_deactivated");
  refresh();
}

export async function saveSchedule(form: FormData) {
  const s = await ownStudent(Number(form.get("id")));
  const slots = [0, 1, 2, 3, 4, 5, 6].flatMap((day) => (form.get(`time${day}`) ? [{ day, time: text(form, `time${day}`).slice(0, 5) }] : []));
  const startsOn = text(form, "startsOn") || s.startsOn || today();
  const minutes = Number(form.get("minutes")) || 60;
  if (!form.get("force")) {
    const conflicts = await findConflicts(s.userId, s.id, slots, minutes, startsOn);
    if (conflicts.length) return conflicts;
  }
  const future = futureRegular(s.id);
  const removed = (await db.delete(classes).where(future).returning()).sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  await db.update(students).set({ slots, startsOn, minutes, scheduledUntil: null }).where(eq(students.id, s.id));
  await log(s.id, "log_schedule", { slots, start: fromLocal(`${startsOn}T00:00`), minutes });
  await fillSchedules(s.userId);
  // Planned subjects, topics, notes, Meet links and Google events follow the order of the classes
  if (removed.length) {
    const created = await db.select({ id: classes.id }).from(classes).where(future).orderBy(classes.startsAt);
    await Promise.all(created.slice(0, removed.length).map(({ id }, i) => db.update(classes).set({ subject: removed[i].subject, topic: removed[i].topic, notes: removed[i].notes, meetLink: removed[i].meetLink, googleEventId: removed[i].googleEventId, googleSynced: removed[i].googleSynced }).where(eq(classes.id, id))));
    await deleteEvents(s.userId, removed.slice(created.length));
  }
  refresh();
  return [];
}
