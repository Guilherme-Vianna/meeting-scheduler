"use server";

import { requireUser } from "@/server/services/auth";
import * as students from "@/server/services/students";
import { changed, text } from "./form";

export async function saveStudent(form: FormData) {
  const user = await requireUser();
  await students.saveStudent(user.id, Number(form.get("id")), { name: text(form, "name"), email: text(form, "email"), phone: text(form, "phone") });
  changed(user.id);
}

export async function setActive(id: number, active: boolean) {
  const user = await requireUser();
  await students.setActive(user.id, id, active);
  changed(user.id);
}

export async function saveSchedule(form: FormData) {
  const user = await requireUser();
  const slots = [0, 1, 2, 3, 4, 5, 6].flatMap((day) => (form.get(`time${day}`) ? [{ day, time: text(form, `time${day}`).slice(0, 5) }] : []));
  const conflicts = await students.saveSchedule(user.id, Number(form.get("id")), slots, Number(form.get("minutes")) || 60, text(form, "startsOn"), !!form.get("force"));
  if (!conflicts.length) changed(user.id);
  return conflicts;
}
