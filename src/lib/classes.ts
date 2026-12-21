import { and, asc, eq, gt, isNotNull, isNull, lt, lte, ne, or, type SQL } from "drizzle-orm";
import { classes, db, logs, students, type Slot, type Status } from "./db";
import type { Key } from "./i18n";
import { getI18n } from "./lang";
import { addDays, dayLabel, dayName, fromLocal, local, time, today, weekday, when } from "./time";

// Logs keep the message key and its values, so History reads in the current language. Older rows are plain text.
type LogVars = { at?: Date; from?: Date; to?: Date; start?: Date; minutes?: number; slots?: Slot[] };
export const log = (studentId: number, key: Key, vars: LogVars = {}) => db.insert(logs).values({ studentId, text: JSON.stringify([key, vars]) });

export async function logText(text: string) {
  if (!text.startsWith("[")) return text;
  const { t, lang } = await getI18n();
  const [key, { slots, start, minutes, ...dates }] = JSON.parse(text);
  return t(key, {
    minutes,
    slots: slots?.map((s: Slot) => `${dayName(s.day, lang)} ${s.time}`).join(", ") || t("noFixedDays"),
    start: start && dayLabel(new Date(start), lang),
    ...Object.fromEntries(Object.entries(dates).map(([k, d]) => [k, when(new Date(d as string), lang)])),
  });
}

export const monthOf = (d: Date) => local(d).slice(0, 7);
export const counts = (status: Status) => status !== "missed" && status !== "makeup";

// Turns each student's weekly slots into classes from the start date up to the end of next month.
export async function fillSchedules(userId: number) {
  const start = today();
  const [y, m] = start.split("-").map(Number);
  const horizon = new Date(Date.UTC(y, m + 1, 1)).toISOString().slice(0, 10);
  const todo = await db
    .update(students)
    .set({ scheduledUntil: horizon })
    .where(and(eq(students.userId, userId), eq(students.active, true), or(isNull(students.scheduledUntil), lt(students.scheduledUntil, horizon))))
    .returning();
  if (!todo.length) return;

  for (const s of todo) {
    const existing = await db.select().from(classes).where(eq(classes.studentId, s.id));
    const taken = new Set(existing.flatMap((c) => [c.startsAt.getTime(), c.movedFrom?.getTime()]));
    const rows = [];
    for (let day = s.startsOn && s.startsOn > start ? s.startsOn : start; day < horizon; day = addDays(day, 1)) {
      for (const slot of s.slots.filter((x) => x.day === weekday(day)).sort((a, b) => a.time.localeCompare(b.time))) {
        const startsAt = fromLocal(`${day}T${slot.time}`);
        if (startsAt < new Date() || taken.has(startsAt.getTime())) continue;
        rows.push({ studentId: s.id, startsAt, minutes: s.minutes });
      }
    }
    if (rows.length) await db.insert(classes).values(rows);
  }
}

const WEEK = 7 * 24 * 60;
const weekMinute = (s: Slot) => s.day * 1440 + Number(s.time.slice(0, 2)) * 60 + Number(s.time.slice(3));

function overlap(a: Slot, aMinutes: number, b: Slot, bMinutes: number) {
  const gap = (weekMinute(b) - weekMinute(a) + WEEK) % WEEK;
  return gap < aMinutes || WEEK - gap < bMinutes;
}

// Other students' weekly slots, plus their moved, extra and make-up classes, that overlap the given slots.
export async function findConflicts(userId: number, studentId: number, slots: Slot[], minutes: number, startsOn: string) {
  const { t, lang } = await getI18n();
  const [others, oneOffs] = await Promise.all([
    db.select().from(students).where(and(eq(students.userId, userId), eq(students.active, true), ne(students.id, studentId))),
    classList(userId, and(ne(classes.studentId, studentId), eq(classes.status, "scheduled"), gt(classes.startsAt, new Date()), or(eq(classes.regular, false), isNotNull(classes.movedFrom)))),
  ]);
  return slots.flatMap((slot) => {
    const label = `${dayName(slot.day, lang)} ${slot.time}`;
    return [
      ...others.flatMap((o) => o.slots.filter((x) => overlap(slot, minutes, x, o.minutes)).map((x) => `${label}: ${t("conflictWeekly", { name: o.name, day: dayName(x.day, lang), time: x.time, minutes: o.minutes })}`)),
      ...oneOffs
        .filter((c) => c.local.slice(0, 10) >= startsOn && overlap(slot, minutes, { day: weekday(c.local.slice(0, 10)), time: c.local.slice(11) }, c.minutes))
        .map((c) => `${label}: ${t("conflictClass", { name: c.student, when: `${c.day}, ${c.time}` })}`),
    ];
  });
}

// Scheduled classes that overlap a single class. Past the generated horizon it checks the weekly slots instead.
export async function findClassConflicts(userId: number, startsAt: Date, minutes: number, ignoreId = 0) {
  const { t, lang } = await getI18n();
  const start = startsAt.getTime();
  const at = local(startsAt);
  const day = at.slice(0, 10);
  const [booked, notGenerated] = await Promise.all([
    classList(userId, and(ne(classes.id, ignoreId), eq(classes.status, "scheduled"), gt(classes.startsAt, new Date(start - 864e5)), lt(classes.startsAt, new Date(start + minutes * 60000)))),
    db.select().from(students).where(and(eq(students.userId, userId), eq(students.active, true), lte(students.scheduledUntil, day), or(isNull(students.startsOn), lte(students.startsOn, day)))),
  ]);
  return [
    ...booked.filter((c) => c.startsAt.getTime() + c.minutes * 60000 > start).map((c) => t("conflictClass", { name: c.student, when: `${c.day}, ${c.time}` })),
    ...notGenerated.flatMap((s) => s.slots.filter((x) => overlap({ day: weekday(day), time: at.slice(11) }, minutes, x, s.minutes)).map((x) => t("conflictWeekly", { name: s.name, day: dayName(x.day, lang), time: x.time, minutes: s.minutes }))),
  ];
}

// Inactive students keep their history, but their scheduled classes are hidden.
export async function classList(userId: number, where?: SQL) {
  const rows = await db
    .select({ c: classes, student: students.name, email: students.email })
    .from(classes)
    .innerJoin(students, eq(students.id, classes.studentId))
    .where(and(eq(students.userId, userId), or(eq(students.active, true), ne(classes.status, "scheduled")), where))
    .orderBy(asc(classes.startsAt));
  const { lang } = await getI18n();
  const now = Date.now();
  return rows.map(({ c, student, email }) => ({
    id: c.id,
    studentId: c.studentId,
    student,
    email,
    status: c.status,
    minutes: c.minutes,
    makeupOf: c.makeupOf,
    subject: c.subject,
    topic: c.topic,
    notes: c.notes,
    meetLink: c.meetLink,
    googleEventId: c.googleEventId,
    startsAt: c.startsAt,
    local: local(c.startsAt),
    day: dayLabel(c.startsAt, lang),
    time: `${time(c.startsAt)}–${time(new Date(c.startsAt.getTime() + c.minutes * 60000))}`,
    movedFrom: c.movedFrom && when(c.movedFrom, lang),
    past: c.startsAt.getTime() + c.minutes * 60000 < now,
  }));
}

export type ClassView = Awaited<ReturnType<typeof classList>>[number];
