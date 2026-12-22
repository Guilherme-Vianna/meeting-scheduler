import type { Meet } from "@/lib/google-meet";
import { getI18n } from "@/lib/lang";
import { dayLabel, time } from "@/lib/time";
import { findClass, insertClasses, updateClass } from "../data/classes";
import type { Status } from "../data/schema";
import { findStudent } from "../data/students";
import { deleteEvents } from "./google";
import { log } from "./history";
import { findClassConflicts } from "./schedule";

export async function setStatus(userId: number, id: number, status: Status) {
  const { c, s } = await findClass(userId, id);
  await Promise.all([updateClass(id, { status }), log(s.id, `log_${status}`, { at: c.startsAt })]);
}

export async function saveLesson(userId: number, id: number, lesson: { subject: string; topic: string; notes?: string }, done: boolean) {
  const { c, s } = await findClass(userId, id);
  await Promise.all([updateClass(c.id, { ...lesson, ...(done && { status: "done" }) }), log(s.id, done ? "log_done" : "log_lesson", { at: c.startsAt })]);
}

// Returns the conflicts. When there are any, nothing is saved unless forced.
export async function reschedule(userId: number, id: number, startsAt: Date, force: boolean) {
  const { c, s } = await findClass(userId, id);
  if (startsAt.getTime() === c.startsAt.getTime()) return [];
  const conflicts = force ? [] : await findClassConflicts(userId, startsAt, c.minutes, c.id);
  if (conflicts.length) return conflicts;
  const original = c.movedFrom ?? c.startsAt;
  await Promise.all([
    updateClass(c.id, { startsAt, movedFrom: original.getTime() === startsAt.getTime() ? null : original }),
    log(s.id, "log_moved", { from: c.startsAt, to: startsAt }),
  ]);
  return [];
}

export async function addClass(userId: number, studentId: number, startsAt: Date, makeupOf: number | null, force: boolean) {
  const s = await findStudent(userId, studentId);
  const conflicts = force ? [] : await findClassConflicts(userId, startsAt, s.minutes);
  if (conflicts.length) return conflicts;
  await Promise.all([
    insertClasses([{ studentId: s.id, startsAt, minutes: s.minutes, regular: false, makeupOf }]),
    log(s.id, makeupOf ? "log_makeupClass" : "log_extraClass", { at: startsAt }),
  ]);
  return [];
}

export async function saveClassMeet(userId: number, id: number, { googleEventId, meetLink }: Meet) {
  const { c, s } = await findClass(userId, id);
  await updateClass(c.id, { googleEventId, meetLink, googleSynced: c.googleSynced ?? "" });
  await Promise.all([c.googleEventId !== googleEventId && deleteEvents(userId, [c]), log(s.id, "log_meet", { at: c.startsAt })]);
}

export async function whatsappLink(userId: number, id: number) {
  const [{ c, s }, { t, lang }] = await Promise.all([findClass(userId, id), getI18n()]);
  const message = t("whatsapp", { name: s.name.split(" ")[0], day: dayLabel(c.startsAt, lang), time: time(c.startsAt) });
  return `https://wa.me/${s.phone.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
}
