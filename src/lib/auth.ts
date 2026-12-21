import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db, sessions, users } from "./db";

export async function currentUser() {
  const token = (await cookies()).get("session")?.value;
  if (!token) return null;
  const [user] = await db
    .select({ id: users.id, name: users.name, email: users.email, googleEmail: users.googleEmail })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(sessions.token, token));
  return user ?? null;
}

export async function requireUser() {
  return (await currentUser()) ?? redirect("/login");
}
