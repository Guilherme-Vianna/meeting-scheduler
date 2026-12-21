import { drizzle } from "drizzle-orm/postgres-js";
import { integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial().primaryKey(),
  name: text().notNull(),
  email: text().unique().notNull(),
  passwordHash: text().notNull(),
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

export const students = pgTable("students", {
  id: serial().primaryKey(),
  userId: integer().notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text().notNull(),
  email: text().notNull(),
  phone: text().notNull(),
});

export const db = drizzle(process.env.DATABASE_URL!, { casing: "snake_case" });
