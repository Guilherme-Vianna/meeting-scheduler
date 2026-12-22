import { and, asc, count, eq, gt, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { db } from "./db";
import { classes, googleDeletions, meetings, newEventId, students, users } from "./schema";

const ownStudents = (userId: number) => db.select({ id: students.id }).from(students).where(eq(students.userId, userId));

// What the Google event must show, or "" when there must be no event. classes.google_synced holds what Google has now.
const wanted = sql<string>`case when ${classes.status} = 'done' or (${classes.status} = 'scheduled' and ${students.active})
  then concat_ws('|', extract(epoch from ${classes.startsAt})::bigint, ${classes.minutes}, ${students.name}, ${students.email}) else '' end`;

// Future classes without a Meet link are sent too, to get one.
// Classes that are past and were never in Google stay out of it.
const outOfSync = (userId: number) =>
  and(
    eq(students.userId, userId),
    or(
      sql`coalesce(${classes.googleSynced}, '') <> ${wanted}`,
      and(isNull(classes.meetLink), eq(classes.status, "scheduled"), eq(students.active, true), gt(classes.startsAt, new Date())),
    ),
    or(isNotNull(classes.googleSynced), gt(classes.startsAt, new Date())),
  );

export const classesOutOfSync = (userId: number) =>
  db
    .select({ eventId: classes.googleEventId, studentId: classes.studentId, wanted, synced: classes.googleSynced, name: students.name, email: students.email, startsAt: classes.startsAt, minutes: classes.minutes })
    .from(classes)
    .innerJoin(students, eq(students.id, classes.studentId))
    .where(outOfSync(userId))
    .orderBy(asc(classes.startsAt));

export async function countPending(userId: number) {
  const [[a], [b]] = await Promise.all([
    db.select({ n: count() }).from(classes).innerJoin(students, eq(students.id, classes.studentId)).where(outOfSync(userId)),
    db.select({ n: count() }).from(googleDeletions).where(eq(googleDeletions.userId, userId)),
  ]);
  return a.n + b.n;
}

export async function getToken(userId: number) {
  const [user] = await db.select({ token: users.googleToken }).from(users).where(eq(users.id, userId));
  return user?.token ?? null;
}
export const setToken = (userId: number, googleToken: string | null) => db.update(users).set({ googleToken }).where(eq(users.id, userId));
export const connectedUsers = () => db.select({ id: users.id }).from(users).where(isNotNull(users.googleToken));

// Runs only if no other job of this user is running. The lock ends with the transaction, even if the server stops.
export const withSyncLock = (userId: number, work: () => Promise<void>) =>
  db.transaction(async (tx) => {
    const [{ locked }] = await tx.execute<{ locked: boolean }>(sql`select pg_try_advisory_xact_lock(hashtext('google_sync'), ${userId}::int) as locked`);
    if (locked) await work();
    return locked;
  });

export const listDeletions = (userId: number) => db.select().from(googleDeletions).where(eq(googleDeletions.userId, userId));
export const insertDeletions = (rows: (typeof googleDeletions.$inferInsert)[]) => db.insert(googleDeletions).values(rows).onConflictDoNothing();
export const clearDeletions = (userId: number, eventIds: string[]) =>
  db.delete(googleDeletions).where(and(eq(googleDeletions.userId, userId), inArray(googleDeletions.googleEventId, eventIds)));

// One query for the whole batch
export const setSynced = (userId: number, done: { eventId: string; wanted: string; link?: string }[]) =>
  db
    .update(classes)
    .set({ googleSynced: sql`d.wanted`, meetLink: sql`coalesce(d.link, ${classes.meetLink})` })
    .from(sql`jsonb_to_recordset(${JSON.stringify(done)}::text::jsonb) as d("eventId" text, wanted text, link text)`)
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
