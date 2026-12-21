import { drizzle } from "drizzle-orm/postgres-js";
import { boolean, date, integer, jsonb, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial().primaryKey(),
  name: text().notNull(),
  email: text().unique().notNull(),
  passwordHash: text().notNull(),
  googleToken: text(),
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

export const plans = pgTable("plans", {
  id: serial().primaryKey(),
  userId: integer().notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text().notNull(),
  lessons: integer().notNull(),
});

export type Slot = { day: number; time: string };

export const students = pgTable("students", {
  id: serial().primaryKey(),
  userId: integer().notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text().notNull(),
  email: text().notNull(),
  phone: text().notNull(),
  planId: integer().references(() => plans.id, { onDelete: "set null" }),
  slots: jsonb().$type<Slot[]>().notNull().default([]),
  subjects: jsonb().$type<string[]>().notNull().default([]),
  minutes: integer().notNull().default(60),
  scheduledUntil: date({ mode: "string" }),
});

export type Status = "scheduled" | "done" | "missed" | "lost";

export const classes = pgTable("classes", {
  id: serial().primaryKey(),
  studentId: integer().notNull().references(() => students.id, { onDelete: "cascade" }),
  startsAt: timestamp({ withTimezone: true }).notNull(),
  minutes: integer().notNull(),
  subject: text().notNull().default(""),
  status: text().$type<Status>().notNull().default("scheduled"),
  regular: boolean().notNull().default(true),
  makeupOf: integer(),
  movedFrom: timestamp({ withTimezone: true }),
  meetLink: text(),
  googleEventId: text(),
});

export const logs = pgTable("logs", {
  id: serial().primaryKey(),
  studentId: integer().notNull().references(() => students.id, { onDelete: "cascade" }),
  at: timestamp({ withTimezone: true }).notNull().defaultNow(),
  text: text().notNull(),
});

export const db = drizzle(process.env.DATABASE_URL!, { casing: "snake_case" });
