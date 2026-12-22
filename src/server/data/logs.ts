import { and, desc, eq } from "drizzle-orm";
import { db } from "./db";
import { logs, students, syncLogs } from "./schema";

export const insertLog = (studentId: number, text: string) => db.insert(logs).values({ studentId, text });
export const insertSyncLogs = (rows: { studentId: number; text: string }[]) => db.insert(syncLogs).values(rows);

export const studentLogs = (studentId: number) => db.select().from(logs).where(eq(logs.studentId, studentId)).orderBy(desc(logs.at)).limit(50);

export function listActivity(userId: number, kind: "changes" | "sync", studentId?: number) {
  const table = kind === "sync" ? syncLogs : logs;
  return db
    .select({ log: table, student: students.name })
    .from(table)
    .innerJoin(students, eq(students.id, table.studentId))
    .where(and(eq(students.userId, userId), studentId ? eq(table.studentId, studentId) : undefined))
    .orderBy(desc(table.id))
    .limit(1000);
}
