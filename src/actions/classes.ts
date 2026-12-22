"use server";

import { fromLocal } from "@/lib/time";
import type { Status } from "@/server/data/schema";
import { requireUser } from "@/server/services/auth";
import * as classes from "@/server/services/classes";
import { changed, text } from "./form";

export async function setStatus(id: number, status: Status) {
  const user = await requireUser();
  await classes.setStatus(user.id, id, status);
  changed(user.id);
}

export async function saveLesson(form: FormData) {
  const user = await requireUser();
  const lesson = { subject: text(form, "subject"), topic: text(form, "topic"), ...(form.has("notes") && { notes: text(form, "notes") }) };
  await classes.saveLesson(user.id, Number(form.get("id")), lesson, form.has("done"));
  changed(user.id);
}

export async function reschedule(form: FormData) {
  const user = await requireUser();
  const conflicts = await classes.reschedule(user.id, Number(form.get("id")), fromLocal(text(form, "at")), !!form.get("force"));
  if (!conflicts.length) changed(user.id);
  return conflicts;
}

export async function addClass(form: FormData) {
  const user = await requireUser();
  const conflicts = await classes.addClass(user.id, Number(form.get("studentId")), fromLocal(text(form, "at")), Number(form.get("makeupOf")) || null, !!form.get("force"));
  if (!conflicts.length) changed(user.id);
  return conflicts;
}

export async function createClassMeet(id: number) {
  const user = await requireUser();
  const result = await classes.createClassMeet(user.id, id);
  if (result.link) changed(user.id);
  return result;
}

export async function whatsappLink(id: number) {
  return classes.whatsappLink((await requireUser()).id, id);
}
