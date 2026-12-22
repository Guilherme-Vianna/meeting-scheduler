import { and, eq, isNull, lt, lte, ne, or } from "drizzle-orm";
import { db } from "./db";
import { students } from "./schema";

const activeOf = (userId: number) => and(eq(students.userId, userId), eq(students.active, true));

export const listStudents = (userId: number) => db.select().from(students).where(eq(students.userId, userId)).orderBy(students.name);

export const studentNames = (userId: number, onlyActive = false) =>
  db.select({ id: students.id, name: students.name }).from(students).where(onlyActive ? activeOf(userId) : eq(students.userId, userId)).orderBy(students.name);

export async function findStudent(userId: number, id: number) {
  const [s] = await db.select().from(students).where(and(eq(students.id, id), eq(students.userId, userId)));
  return s;
}

export async function studentByToken(token: string) {
  const [s] = await db.select().from(students).where(and(eq(students.shareToken, token), eq(students.active, true)));
  return s;
}

export async function insertStudent(values: typeof students.$inferInsert) {
  const [s] = await db.insert(students).values(values).returning({ id: students.id });
  return s.id;
}

export const updateStudent = (userId: number, id: number, values: Partial<typeof students.$inferInsert>) =>
  db.update(students).set(values).where(and(eq(students.id, id), eq(students.userId, userId)));

export const otherActiveStudents = (userId: number, id: number) => db.select().from(students).where(and(activeOf(userId), ne(students.id, id)));

// Marks the students whose classes are not generated up to the horizon, and returns them
export const claimUnfilled = (userId: number, horizon: string) =>
  db
    .update(students)
    .set({ scheduledUntil: horizon })
    .where(and(activeOf(userId), or(isNull(students.scheduledUntil), lt(students.scheduledUntil, horizon))))
    .returning();

// Students with weekly slots on a day whose classes are not generated yet
export const notGeneratedOn = (userId: number, day: string) =>
  db.select().from(students).where(and(activeOf(userId), lte(students.scheduledUntil, day), or(isNull(students.startsOn), lte(students.startsOn, day))));
