import { and, asc, eq, isNull, lt, or, type SQL } from "drizzle-orm";
import { classes, db, logs, plans, students, type Status } from "./db";
import { addDays, dayLabel, fromLocal, local, time, today, weekday, when } from "./time";

export const log = (studentId: number, text: string) => db.insert(logs).values({ studentId, text });

export const monthOf = (d: Date) => local(d).slice(0, 7);
export const counts = (status: Status) => status !== "missed" && status !== "lost";

// Turns each student's weekly slots into classes up to the end of next month, within the plan's lessons per month.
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
  const planList = await db.select().from(plans).where(eq(plans.userId, userId));

  for (const s of todo) {
    const lessons = planList.find((p) => p.id === s.planId)?.lessons;
    const existing = await db.select().from(classes).where(eq(classes.studentId, s.id));
    const taken = new Set(existing.flatMap((c) => [c.startsAt.getTime(), c.movedFrom?.getTime()]));
    const used: Record<string, number> = {};
    for (const c of existing) if (counts(c.status)) used[monthOf(c.startsAt)] = (used[monthOf(c.startsAt)] ?? 0) + 1;
    let next = existing.filter((c) => c.regular).length;
    const rows = [];
    for (let day = start; day < horizon; day = addDays(day, 1)) {
      for (const slot of s.slots.filter((x) => x.day === weekday(day)).sort((a, b) => a.time.localeCompare(b.time))) {
        const startsAt = fromLocal(`${day}T${slot.time}`);
        const month = day.slice(0, 7);
        if (startsAt < new Date() || taken.has(startsAt.getTime()) || (lessons && (used[month] ?? 0) >= lessons)) continue;
        used[month] = (used[month] ?? 0) + 1;
        rows.push({ studentId: s.id, startsAt, minutes: s.minutes, subject: s.subjects[next++] ?? "" });
      }
    }
    if (rows.length) await db.insert(classes).values(rows);
  }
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
    subject: c.subject,
    status: c.status,
    minutes: c.minutes,
    meetLink: c.meetLink,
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
