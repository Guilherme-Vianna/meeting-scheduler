"use server";

import { and, eq, gt, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { fillSchedules, findConflicts, log } from "@/lib/classes";
import { classes, db, students, type Status } from "@/lib/db";
import { DAYS, fromLocal, today, when } from "@/lib/time";

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const refresh = () => revalidatePath("/", "layout");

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

const labels: Record<Status, string> = {
  scheduled: "Class reopened",
  done: "Class done",
  missed: "Class missed, make-up owed",
  lost: "Make-up waived",
};

export async function setStatus(id: number, status: Status) {
  const { c, s } = await own(id);
  await db.update(classes).set({ status }).where(eq(classes.id, id));
  await log(s.id, `${labels[status]}: ${when(c.startsAt)}`);
  refresh();
}

export async function reschedule(form: FormData) {
  const { c, s } = await own(Number(form.get("id")));
  const startsAt = fromLocal(text(form, "at"));
  await db.update(classes).set({ startsAt, movedFrom: c.movedFrom ?? c.startsAt }).where(eq(classes.id, c.id));
  await log(s.id, `Class moved from ${when(c.startsAt)} to ${when(startsAt)}`);
  refresh();
}

export async function addClass(form: FormData) {
  const s = await ownStudent(Number(form.get("studentId")));
  const makeupOf = Number(form.get("makeupOf")) || null;
  const startsAt = fromLocal(text(form, "at"));
  await db.insert(classes).values({ studentId: s.id, startsAt, minutes: s.minutes, regular: false, makeupOf });
  await log(s.id, `${makeupOf ? "Make-up" : "Extra class"} scheduled: ${when(startsAt)}`);
  refresh();
}

export async function whatsappLink(id: number) {
  const { c, s } = await own(id);
  const message = `Hi ${s.name.split(" ")[0]}! Our English class is on ${when(c.startsAt)}.`;
  return `https://wa.me/${s.phone.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
}

export async function saveStudent(form: FormData) {
  const user = await requireUser();
  const id = Number(form.get("id"));
  const values = { name: text(form, "name") };
  if (id) {
    await db.update(students).set(values).where(and(eq(students.id, id), eq(students.userId, user.id)));
    await log(id, "Student details updated");
  } else {
    const [s] = await db.insert(students).values({ ...values, userId: user.id }).returning();
    await log(s.id, "Student added");
  }
  refresh();
}

export async function saveSchedule(form: FormData) {
  const s = await ownStudent(Number(form.get("id")));
  const slots = DAYS.flatMap((_, day) => (form.get(`time${day}`) ? [{ day, time: text(form, `time${day}`).slice(0, 5) }] : []));
  const startsOn = text(form, "startsOn") || s.startsOn || today();
  const minutes = Number(form.get("minutes")) || 60;
  if (!form.get("force")) {
    const conflicts = await findConflicts(s.userId, s.id, slots, minutes, startsOn);
    if (conflicts.length) return conflicts;
  }
  await db
    .delete(classes)
    .where(and(eq(classes.studentId, s.id), eq(classes.status, "scheduled"), eq(classes.regular, true), isNull(classes.movedFrom), gt(classes.startsAt, new Date())));
  await db.update(students).set({ slots, startsOn, minutes, scheduledUntil: null }).where(eq(students.id, s.id));
  await log(s.id, `Schedule set to ${slots.map((x) => `${DAYS[x.day]} ${x.time}`).join(", ") || "no fixed days"} from ${startsOn}, ${minutes} min`);
  await fillSchedules(s.userId);
  refresh();
  return [];
}
