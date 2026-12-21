import { and, asc, eq, gt, isNotNull, isNull, lt, ne, or, type SQL } from "drizzle-orm";
import { classes, db, logs, students, type Slot, type Status } from "./db";
import { DAYS, addDays, dayLabel, fromLocal, local, time, today, weekday, when } from "./time";

export const log = (studentId: number, text: string) => db.insert(logs).values({ studentId, text });

export const monthOf = (d: Date) => local(d).slice(0, 7);
export const counts = (status: Status) => status !== "missed" && status !== "lost";

// Turns each student's weekly slots into classes from the start date up to the end of next month.
export async function fillSchedules(userId: number) {
  const start = today();
  const [y, m] = start.split("-").map(Number);
  const horizon = new Date(Date.UTC(y, m + 1, 1)).toISOString().slice(0, 10);
  const todo = await db
    .update(students)
    .set({ scheduledUntil: horizon })
    .where(and(eq(students.userId, userId), or(isNull(students.scheduledUntil), lt(students.scheduledUntil, horizon))))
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
  const [others, oneOffs] = await Promise.all([
    db.select().from(students).where(and(eq(students.userId, userId), ne(students.id, studentId))),
    classList(userId, and(ne(classes.studentId, studentId), eq(classes.status, "scheduled"), gt(classes.startsAt, new Date()), or(eq(classes.regular, false), isNotNull(classes.movedFrom)))),
  ]);
  return slots.flatMap((slot) => {
    const label = `${DAYS[slot.day]} ${slot.time}`;
    return [
      ...others.flatMap((o) => o.slots.filter((x) => overlap(slot, minutes, x, o.minutes)).map((x) => `${label}: ${o.name} has class every ${DAYS[x.day]} at ${x.time} (${o.minutes} min)`)),
      ...oneOffs
        .filter((c) => c.local.slice(0, 10) >= startsOn && overlap(slot, minutes, { day: weekday(c.local.slice(0, 10)), time: c.local.slice(11) }, c.minutes))
        .map((c) => `${label}: ${c.student} has a class on ${c.day}, ${c.time}`),
    ];
  });
}

export async function classList(userId: number, where?: SQL) {
  const rows = await db
    .select({ c: classes, student: students.name, phone: students.phone })
    .from(classes)
    .innerJoin(students, eq(students.id, classes.studentId))
    .where(and(eq(students.userId, userId), where))
    .orderBy(asc(classes.startsAt));
  const now = Date.now();
  return rows.map(({ c, student }) => ({
    id: c.id,
    studentId: c.studentId,
    student,
    status: c.status,
    minutes: c.minutes,
    makeupOf: c.makeupOf,
    startsAt: c.startsAt,
    local: local(c.startsAt),
    day: dayLabel(c.startsAt),
    time: `${time(c.startsAt)}–${time(new Date(c.startsAt.getTime() + c.minutes * 60000))}`,
    movedFrom: c.movedFrom && when(c.movedFrom),
    past: c.startsAt.getTime() + c.minutes * 60000 < now,
  }));
}

export type ClassView = Awaited<ReturnType<typeof classList>>[number];
