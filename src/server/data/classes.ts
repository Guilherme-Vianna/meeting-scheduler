import { and, asc, eq, gt, gte, isNotNull, isNull, lt, ne, or, sql, type SQL } from "drizzle-orm";
import { db } from "./db";
import { classes, students, type Status } from "./schema";

export type ClassFilter = { studentId?: number; status?: Status; from?: Date; to?: Date };

// Inactive students keep their history, but their scheduled classes are hidden.
export const findClasses = async (userId: number, { studentId, status, from, to }: ClassFilter = {}, extra?: SQL) =>
  db
    .select({ c: classes, student: students.name, email: students.email })
    .from(classes)
    .innerJoin(students, eq(students.id, classes.studentId))
    .where(and(
      eq(students.userId, userId),
      or(eq(students.active, true), ne(classes.status, "scheduled")),
      studentId === undefined ? undefined : eq(classes.studentId, studentId),
      status && eq(classes.status, status),
      from && gte(classes.startsAt, from),
      to && lt(classes.startsAt, to),
      extra,
    ))
    .orderBy(asc(classes.startsAt));

export const findMakeupCredits = (userId: number) =>
  findClasses(userId, { status: "makeup" }, and(eq(students.active, true), sql`not exists (select 1 from classes m where m.makeup_of = ${classes.id})`));

// Other students' future classes that are not in their weekly slots: moved, extra and make-up
export const findOneOffs = (userId: number, studentId: number) =>
  findClasses(userId, { status: "scheduled", from: new Date() }, and(ne(classes.studentId, studentId), or(eq(classes.regular, false), isNotNull(classes.movedFrom))));

export async function findClass(userId: number, id: number) {
  const [row] = await db
    .select({ c: classes, s: students })
    .from(classes)
    .innerJoin(students, eq(students.id, classes.studentId))
    .where(and(eq(classes.id, id), eq(students.userId, userId)));
  return row;
}

export const classTimes = (studentId: number) => db.select({ startsAt: classes.startsAt, movedFrom: classes.movedFrom }).from(classes).where(eq(classes.studentId, studentId));

export const insertClasses = (rows: (typeof classes.$inferInsert)[]) => db.insert(classes).values(rows);
export const updateClass = (id: number, values: Partial<typeof classes.$inferInsert>) => db.update(classes).set(values).where(eq(classes.id, id));

type Details = Pick<typeof classes.$inferSelect, "id" | "subject" | "topic" | "notes" | "meetLink" | "googleEventId" | "googleSynced">;

// One query for all the classes
export const updateDetails = (rows: Details[]) =>
  db
    .update(classes)
    .set({ subject: sql`d.subject`, topic: sql`d.topic`, notes: sql`d.notes`, meetLink: sql`d."meetLink"`, googleEventId: sql`d."googleEventId"`, googleSynced: sql`d."googleSynced"` })
    .from(sql`jsonb_to_recordset(${JSON.stringify(rows)}::text::jsonb) as d(id int, subject text, topic text, notes text, "meetLink" text, "googleEventId" text, "googleSynced" text)`)
    .where(sql`${classes.id} = d.id`);

const futureRegular = (studentId: number) =>
  and(eq(classes.studentId, studentId), eq(classes.status, "scheduled"), eq(classes.regular, true), isNull(classes.movedFrom), gt(classes.startsAt, new Date()));

export const futureRegularIds = (studentId: number) => db.select({ id: classes.id }).from(classes).where(futureRegular(studentId)).orderBy(classes.startsAt);
export const deleteFutureRegular = (studentId: number) => db.delete(classes).where(futureRegular(studentId)).returning();
export const deleteFutureUntouched = (studentId: number) =>
  db.delete(classes).where(and(futureRegular(studentId), eq(classes.subject, ""), eq(classes.topic, ""), eq(classes.notes, ""), isNull(classes.meetLink))).returning();
