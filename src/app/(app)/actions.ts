"use server";

import { and, eq, gt, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { fillSchedules, log } from "@/lib/classes";
import { classes, db, plans, students, users, type Status } from "@/lib/db";
import { createMeet, deleteEvent, moveEvent } from "@/lib/google";
import { DAYS, fromLocal, when } from "@/lib/time";

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const refresh = () => revalidatePath("/", "layout");

async function own(id: number) {
  const user = await requireUser();
  const [row] = await db
    .select({ c: classes, s: students, token: users.googleToken })
    .from(classes)
    .innerJoin(students, eq(students.id, classes.studentId))
    .innerJoin(users, eq(users.id, students.userId))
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
  await log(s.id, `${labels[status]}: ${when(c.startsAt)}${c.subject && ` · ${c.subject}`}`);
  refresh();
}

export async function reschedule(form: FormData) {
  const { c, s, token } = await own(Number(form.get("id")));
  const startsAt = fromLocal(text(form, "at"));
  await db.update(classes).set({ startsAt, movedFrom: c.movedFrom ?? c.startsAt }).where(eq(classes.id, c.id));
  if (token && c.googleEventId) await moveEvent(token, c.googleEventId, startsAt, c.minutes);
  await log(s.id, `Class moved from ${when(c.startsAt)} to ${when(startsAt)}`);
  refresh();
}

export async function addClass(form: FormData) {
  const s = await ownStudent(Number(form.get("studentId")));
  const makeupOf = Number(form.get("makeupOf")) || null;
  const startsAt = fromLocal(text(form, "at"));
  const subject = text(form, "subject");
  await db.insert(classes).values({ studentId: s.id, startsAt, minutes: s.minutes, subject, regular: false, makeupOf });
  await log(s.id, `${makeupOf ? "Make-up" : "Extra class"} scheduled: ${when(startsAt)}${subject && ` · ${subject}`}`);
  refresh();
}

export async function setSubject(form: FormData) {
  const { c, s } = await own(Number(form.get("id")));
  const subject = text(form, "subject");
  await db.update(classes).set({ subject }).where(eq(classes.id, c.id));
  await log(s.id, `Subject of ${when(c.startsAt)} set to "${subject}"`);
  refresh();
}

export async function meetLink(id: number) {
  const { c, s, token } = await own(id);
  if (c.meetLink || !token) return c.meetLink;
  const meet = await createMeet(token, `English class · ${s.name}`, c.startsAt, c.minutes);
  await db.update(classes).set(meet).where(eq(classes.id, id));
  return meet.meetLink ?? null;
}

export async function whatsappLink(id: number) {
  const { c, s } = await own(id);
  const link = await meetLink(id);
  const message = `Hi ${s.name.split(" ")[0]}! Our English class${c.subject && ` (${c.subject})`} is on ${when(c.startsAt)}.${link ? `\nJoin here: ${link}` : ""}`;
  return `https://wa.me/${s.phone.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
}

export async function saveStudent(form: FormData) {
  const user = await requireUser();
  const id = Number(form.get("id"));
  const values = { name: text(form, "name"), email: text(form, "email"), phone: text(form, "phone") };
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
  const slots = DAYS.flatMap((_, day) => (form.get(`on${day}`) ? [{ day, time: text(form, `time${day}`) }] : []));
  const subjects = text(form, "subjects").split("\n").map((x) => x.trim()).filter(Boolean);
  const planId = Number(form.get("planId")) || null;
  const removed = await db
    .delete(classes)
    .where(and(eq(classes.studentId, s.id), eq(classes.status, "scheduled"), eq(classes.regular, true), isNull(classes.movedFrom), gt(classes.startsAt, new Date())))
    .returning();
  const [{ googleToken }] = await db.select({ googleToken: users.googleToken }).from(users).where(eq(users.id, s.userId));
  if (googleToken) await Promise.all(removed.flatMap((c) => (c.googleEventId ? [deleteEvent(googleToken, c.googleEventId)] : [])));
  await db.update(students).set({ slots, subjects, planId, minutes: Number(form.get("minutes")) || 60, scheduledUntil: null }).where(eq(students.id, s.id));
  await log(s.id, `Schedule set to ${slots.map((x) => `${DAYS[x.day]} ${x.time}`).join(", ") || "no fixed days"} with ${subjects.length} subjects`);
  await fillSchedules(s.userId);
  refresh();
}

export async function savePlan(form: FormData) {
  const user = await requireUser();
  const id = Number(form.get("id"));
  const values = { name: text(form, "name"), lessons: Number(form.get("lessons")) };
  if (id) await db.update(plans).set(values).where(and(eq(plans.id, id), eq(plans.userId, user.id)));
  else await db.insert(plans).values({ ...values, userId: user.id });
  refresh();
}
