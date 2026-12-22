import { and, count, eq, gt, ne, or, sql } from "drizzle-orm";
import { db } from "./db";
import { loginFailures, sessions, users } from "./schema";

export const listUsers = () => db.select({ id: users.id, name: users.name, email: users.email }).from(users).orderBy(users.name);

export async function userByEmail(email: string) {
  const [user] = await db.select().from(users).where(eq(users.email, email));
  return user;
}

export async function passwordHashOf(id: number) {
  const [user] = await db.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.id, id));
  return user.passwordHash;
}

export async function userByToken(token: string) {
  const [user] = await db
    .select({ id: users.id, name: users.name, email: users.email, googleEmail: users.googleEmail, googleConnected: sql<boolean>`${users.googleToken} is not null` })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(sessions.token, token));
  return user ?? null;
}

// False when the email is already registered
export async function insertUser(values: typeof users.$inferInsert) {
  return (await db.insert(users).values(values).onConflictDoNothing().returning({ id: users.id })).length > 0;
}

export const setPasswordHash = (id: number, passwordHash: string) => db.update(users).set({ passwordHash }).where(eq(users.id, id));

export const insertSession = (token: string, userId: number) => db.insert(sessions).values({ token, userId });
export const deleteSession = (token: string) => db.delete(sessions).where(eq(sessions.token, token));
export const deleteOtherSessions = (userId: number, token: string) => db.delete(sessions).where(and(eq(sessions.userId, userId), ne(sessions.token, token)));

export async function recentFailures(email: string, ip: string) {
  const [{ failures }] = await db
    .select({ failures: count() })
    .from(loginFailures)
    .where(and(or(eq(loginFailures.email, email), eq(loginFailures.ip, ip)), gt(loginFailures.at, sql`now() - interval '15 minutes'`)));
  return failures;
}

export const insertFailure = (email: string, ip: string) => db.insert(loginFailures).values({ email, ip });
export const clearFailures = (email: string) => db.delete(loginFailures).where(eq(loginFailures.email, email));
