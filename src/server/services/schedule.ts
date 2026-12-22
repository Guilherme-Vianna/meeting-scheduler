import { getI18n } from "@/lib/lang";
import { addDays, dayName, fromLocal, local, today, weekday } from "@/lib/time";
import { classTimes, findOneOffs, insertClasses } from "../data/classes";
import type { Slot } from "../data/schema";
import { claimUnfilled, notGeneratedOn, otherActiveStudents } from "../data/students";
import { classList, toViews } from "./class-list";

// Turns each student's weekly slots into classes from the start date up to the end of next month.
export async function fillSchedules(userId: number) {
  const start = today();
  const [y, m] = start.split("-").map(Number);
  const horizon = new Date(Date.UTC(y, m + 1, 1)).toISOString().slice(0, 10);
  await Promise.all((await claimUnfilled(userId, horizon)).map(async (s) => {
    const taken = new Set((await classTimes(s.id)).flatMap((c) => [c.startsAt.getTime(), c.movedFrom?.getTime()]));
    const rows = [];
    for (let day = s.startsOn && s.startsOn > start ? s.startsOn : start; day < horizon; day = addDays(day, 1)) {
      for (const slot of s.slots.filter((x) => x.day === weekday(day)).sort((a, b) => a.time.localeCompare(b.time))) {
        const startsAt = fromLocal(`${day}T${slot.time}`);
        if (startsAt < new Date() || taken.has(startsAt.getTime())) continue;
        rows.push({ studentId: s.id, startsAt, minutes: s.minutes });
      }
    }
    if (rows.length) await insertClasses(rows);
  }));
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
  const [others, oneOffs] = await Promise.all([otherActiveStudents(userId, studentId), toViews(findOneOffs(userId, studentId))]);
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
    classList(userId, { status: "scheduled", from: new Date(start - 864e5), to: new Date(start + minutes * 60000) }),
    notGeneratedOn(userId, day),
  ]);
  return [
    ...booked.filter((c) => c.id !== ignoreId && c.startsAt.getTime() + c.minutes * 60000 > start).map((c) => t("conflictClass", { name: c.student, when: `${c.day}, ${c.time}` })),
    ...notGenerated.flatMap((s) => s.slots.filter((x) => overlap({ day: weekday(day), time: at.slice(11) }, minutes, x, s.minutes)).map((x) => t("conflictWeekly", { name: s.name, day: dayName(x.day, lang), time: x.time, minutes: s.minutes }))),
  ];
}
