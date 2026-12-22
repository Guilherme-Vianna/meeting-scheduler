"use server";

import type { Meet } from "@/lib/google-meet";
import { fromLocal } from "@/lib/time";
import type { Status } from "@/server/data/schema";
import { requireUser } from "@/server/services/auth";
import * as classes from "@/server/services/classes";
import { refresh, text } from "./form";

export async function setStatus(id: number, status: Status) {
  await classes.setStatus((await requireUser()).id, id, status);
  refresh();
}

export async function saveLesson(form: FormData) {
  const user = await requireUser();
  const lesson = { subject: text(form, "subject"), topic: text(form, "topic"), ...(form.has("notes") && { notes: text(form, "notes") }) };
  await classes.saveLesson(user.id, Number(form.get("id")), lesson, form.has("done"));
  refresh();
}

export async function reschedule(form: FormData) {
  const user = await requireUser();
  const conflicts = await classes.reschedule(user.id, Number(form.get("id")), fromLocal(text(form, "at")), !!form.get("force"));
  if (!conflicts.length) refresh();
  return conflicts;
}

export async function addClass(form: FormData) {
  const user = await requireUser();
  const conflicts = await classes.addClass(user.id, Number(form.get("studentId")), fromLocal(text(form, "at")), Number(form.get("makeupOf")) || null, !!form.get("force"));
  if (!conflicts.length) refresh();
  return conflicts;
}

export async function saveClassMeet(id: number, meet: Meet) {
  await classes.saveClassMeet((await requireUser()).id, id, meet);
  refresh();
}

export async function whatsappLink(id: number) {
  return classes.whatsappLink((await requireUser()).id, id);
}
