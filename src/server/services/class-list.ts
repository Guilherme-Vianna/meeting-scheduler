import { getI18n } from "@/lib/lang";
import { dayLabel, local, time, when } from "@/lib/time";
import { findClasses, findMakeupCredits, type ClassFilter } from "../data/classes";
import type { Status } from "../data/schema";

export const counts = (status: Status) => status !== "missed" && status !== "makeup";

export const classList = (userId: number, filter?: ClassFilter) => toViews(findClasses(userId, filter));
export const makeupCredits = (userId: number) => toViews(findMakeupCredits(userId));

export async function toViews(query: ReturnType<typeof findClasses>) {
  const [rows, { lang }] = await Promise.all([query, getI18n()]);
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
