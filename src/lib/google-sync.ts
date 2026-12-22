import { and, asc, eq, gt, isNotNull, or, sql } from "drizzle-orm";
import { classes, db, googleDeletions, students } from "./db";

// What the Google event must show, or "" when there must be no event. classes.google_synced holds what Google has now.
const wanted = sql<string>`case when ${classes.status} = 'done' or (${classes.status} = 'scheduled' and ${students.active})
  then concat_ws('|', extract(epoch from ${classes.startsAt})::bigint, ${classes.minutes}, ${students.name}, ${students.email}) else '' end`;

// Classes that are past and were never in Google stay out of it.
export async function pendingSync(userId: number) {
  const [rows, deleted] = await Promise.all([
    db
      .select({ eventId: classes.googleEventId, studentId: classes.studentId, wanted, synced: classes.googleSynced, name: students.name, email: students.email, startsAt: classes.startsAt, minutes: classes.minutes })
      .from(classes)
      .innerJoin(students, eq(students.id, classes.studentId))
      .where(and(eq(students.userId, userId), sql`coalesce(${classes.googleSynced}, '') <> ${wanted}`, or(isNotNull(classes.googleSynced), gt(classes.startsAt, new Date()))))
      .orderBy(asc(classes.startsAt)),
    db.select().from(googleDeletions).where(eq(googleDeletions.userId, userId)),
  ]);
  return [
    ...deleted.map((d) => ({ eventId: d.googleEventId, studentId: d.studentId, wanted: "", synced: "", name: "", email: "", oldEmail: "", start: d.startsAt?.toISOString() ?? "", end: "", notify: true })),
    ...rows.map(({ startsAt, minutes, ...r }) => ({
      ...r,
      oldEmail: r.synced?.split("|").pop() ?? "",
      start: startsAt.toISOString(),
      end: new Date(startsAt.getTime() + minutes * 60000).toISOString(),
      notify: startsAt > new Date(),
    })),
  ];
}
