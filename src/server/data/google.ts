import { and, asc, eq, gt, inArray, isNotNull, or, sql } from "drizzle-orm";
import { db } from "./db";
import { classes, googleDeletions, meetings, newEventId, students, users } from "./schema";

const ownStudents = (userId: number) => db.select({ id: students.id }).from(students).where(eq(students.userId, userId));

// What the Google event must show, or "" when there must be no event. classes.google_synced holds what Google has now.
const wanted = sql<string>`case when ${classes.status} = 'done' or (${classes.status} = 'scheduled' and ${students.active})
  then concat_ws('|', extract(epoch from ${classes.startsAt})::bigint, ${classes.minutes}, ${students.name}, ${students.email}) else '' end`;

// Classes that are past and were never in Google stay out of it.
export const classesOutOfSync = (userId: number) =>
  db
    .select({ eventId: classes.googleEventId, studentId: classes.studentId, wanted, synced: classes.googleSynced, name: students.name, email: students.email, startsAt: classes.startsAt, minutes: classes.minutes })
    .from(classes)
    .innerJoin(students, eq(students.id, classes.studentId))
    .where(and(eq(students.userId, userId), sql`coalesce(${classes.googleSynced}, '') <> ${wanted}`, or(isNotNull(classes.googleSynced), gt(classes.startsAt, new Date()))))
    .orderBy(asc(classes.startsAt));

export const listDeletions = (userId: number) => db.select().from(googleDeletions).where(eq(googleDeletions.userId, userId));
export const insertDeletions = (rows: (typeof googleDeletions.$inferInsert)[]) => db.insert(googleDeletions).values(rows).onConflictDoNothing();
export const clearDeletions = (userId: number, eventIds: string[]) =>
  db.delete(googleDeletions).where(and(eq(googleDeletions.userId, userId), inArray(googleDeletions.googleEventId, eventIds)));

// One query for the whole batch
export const setSynced = (userId: number, done: { eventId: string; wanted: string }[]) =>
  db
    .update(classes)
    .set({ googleSynced: sql`d.wanted` })
    .from(sql`jsonb_to_recordset(${JSON.stringify(done)}::text::jsonb) as d("eventId" text, wanted text)`)
    .where(and(sql`${classes.googleEventId} = d."eventId"`, inArray(classes.studentId, ownStudents(userId))));

export const insertMeeting = (values: typeof meetings.$inferInsert) => db.insert(meetings).values(values).onConflictDoNothing();

// Another account's calendar starts empty: every class gets a new event there, and future Meet links, which belong to the old account, are dropped.
export const switchGoogleAccount = (userId: number, googleEmail: string) =>
  db.transaction(async (tx) => {
    await tx.update(users).set({ googleEmail }).where(eq(users.id, userId));
    await tx.delete(googleDeletions).where(eq(googleDeletions.userId, userId));
    await tx
      .update(classes)
      .set({ googleEventId: newEventId, googleSynced: null, meetLink: sql`case when ${classes.startsAt} > now() then null else ${classes.meetLink} end` })
      .where(inArray(classes.studentId, ownStudents(userId)));
  });
