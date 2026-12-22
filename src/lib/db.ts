import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import { boolean, date, integer, jsonb, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial().primaryKey(),
  name: text().notNull(),
  email: text().unique().notNull(),
  passwordHash: text().notNull(),
  googleEmail: text(),
});

export const sessions = pgTable("sessions", {
  token: text().primaryKey(),
  userId: integer().notNull().references(() => users.id, { onDelete: "cascade" }),
});

export const loginFailures = pgTable("login_failures", {
  email: text().notNull(),
  ip: text().notNull(),
  at: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export type Slot = { day: number; time: string };

export const students = pgTable("students", {
  id: serial().primaryKey(),
  userId: integer().notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text().notNull(),
  email: text().notNull().default(""),
  phone: text().notNull().default(""),
  startsOn: date({ mode: "string" }),
  slots: jsonb().$type<Slot[]>().notNull().default([]),
  minutes: integer().notNull().default(60),
  scheduledUntil: date({ mode: "string" }),
  active: boolean().notNull().default(true),
  shareToken: text().notNull().unique().default(sql`gen_random_uuid()::text`),
});

export type Status = "scheduled" | "done" | "missed" | "makeup";

export const newEventId = sql`replace(gen_random_uuid()::text, '-', '')`;

export const classes = pgTable("classes", {
  id: serial().primaryKey(),
  studentId: integer().notNull().references(() => students.id, { onDelete: "cascade" }),
  startsAt: timestamp({ withTimezone: true }).notNull(),
  minutes: integer().notNull(),
  status: text().$type<Status>().notNull().default("scheduled"),
  regular: boolean().notNull().default(true),
  makeupOf: integer(),
  subject: text().notNull().default(""),
  topic: text().notNull().default(""),
  notes: text().notNull().default(""),
  movedFrom: timestamp({ withTimezone: true }),
  meetLink: text(),
  googleEventId: text().notNull().default(newEventId),
  googleSynced: text(),
});

// Google events of deleted classes, until the browser deletes them there too
export const googleDeletions = pgTable("google_deletions", {
  googleEventId: text().primaryKey(),
  userId: integer().notNull().references(() => users.id, { onDelete: "cascade" }),
  studentId: integer().references(() => students.id, { onDelete: "set null" }),
  startsAt: timestamp({ withTimezone: true }),
});

export const meetings = pgTable("meetings", {
  id: serial().primaryKey(),
  userId: integer().notNull().references(() => users.id, { onDelete: "cascade" }),
  googleEventId: text().notNull().unique(),
  meetUrl: text().notNull(),
  title: text().notNull(),
  startsAt: timestamp({ withTimezone: true }).notNull(),
  endsAt: timestamp({ withTimezone: true }).notNull(),
  attendees: jsonb().$type<string[]>().notNull(),
});

export const logs = pgTable("logs", {
  id: serial().primaryKey(),
  studentId: integer().notNull().references(() => students.id, { onDelete: "cascade" }),
  at: timestamp({ withTimezone: true }).notNull().defaultNow(),
  text: text().notNull(),
});

// What was sent to Google Calendar, one row per class
export const syncLogs = pgTable("sync_logs", {
  id: serial().primaryKey(),
  studentId: integer().notNull().references(() => students.id, { onDelete: "cascade" }),
  at: timestamp({ withTimezone: true }).notNull().defaultNow(),
  text: text().notNull(),
});

export const db = drizzle(process.env.DATABASE_URL!, { casing: "snake_case" });
