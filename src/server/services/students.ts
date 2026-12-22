import { fromLocal, today } from "@/lib/time";
import { deleteFutureRegular, deleteFutureUntouched, futureRegularIds, updateClass } from "../data/classes";
import type { Slot } from "../data/schema";
import { findStudent, insertStudent, updateStudent } from "../data/students";
import { deleteEvents } from "./google";
import { log } from "./history";
import { fillSchedules, findConflicts } from "./schedule";

export { findStudent, listStudents, studentByToken, studentNames } from "../data/students";

export async function saveStudent(userId: number, id: number, values: { name: string; email: string; phone: string }) {
  if (id) await Promise.all([updateStudent(userId, id, values), log(id, "log_updated")]);
  else await log(await insertStudent({ ...values, userId }), "log_added");
}

// Deactivating removes the future classes the weekly schedule can create again; ones with details, moved or extra stay hidden.
export async function setActive(userId: number, id: number, active: boolean) {
  const s = await findStudent(userId, id);
  await updateStudent(userId, s.id, { active, scheduledUntil: null });
  if (active) await fillSchedules(userId);
  else await deleteEvents(userId, await deleteFutureUntouched(s.id));
  await log(s.id, active ? "log_activated" : "log_deactivated");
}

// Returns the conflicts. When there are any, nothing is saved unless forced.
export async function saveSchedule(userId: number, id: number, slots: Slot[], minutes: number, startDate: string, force: boolean) {
  const s = await findStudent(userId, id);
  const startsOn = startDate || s.startsOn || today();
  const conflicts = force ? [] : await findConflicts(userId, s.id, slots, minutes, startsOn);
  if (conflicts.length) return conflicts;
  const removed = (await deleteFutureRegular(s.id)).sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  await updateStudent(userId, s.id, { slots, startsOn, minutes, scheduledUntil: null });
  await Promise.all([log(s.id, "log_schedule", { slots, start: fromLocal(`${startsOn}T00:00`), minutes }), fillSchedules(userId)]);
  // Planned subjects, topics, notes, Meet links and Google events follow the order of the classes
  if (removed.length) {
    const created = await futureRegularIds(s.id);
    await Promise.all(created.slice(0, removed.length).map(({ id }, i) => {
      const { subject, topic, notes, meetLink, googleEventId, googleSynced } = removed[i];
      return updateClass(id, { subject, topic, notes, meetLink, googleEventId, googleSynced });
    }));
    await deleteEvents(userId, removed.slice(created.length));
  }
  return [];
}
