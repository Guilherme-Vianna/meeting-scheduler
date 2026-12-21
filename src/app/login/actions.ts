"use server";

import { randomBytes } from "node:crypto";
import { and, count, eq, gt, or, sql } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db, loginFailures, sessions, users } from "@/lib/db";
import { verifyPassword } from "@/lib/password";

const MAX_FAILURES = 5;

export async function login(form: FormData) {
  const email = String(form.get("email")).trim().toLowerCase();
  const password = String(form.get("password"));
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] ?? "unknown";

  const [{ failures }] = await db
    .select({ failures: count() })
    .from(loginFailures)
    .where(and(
      or(eq(loginFailures.email, email), eq(loginFailures.ip, ip)),
      gt(loginFailures.at, sql`now() - interval '15 minutes'`),
    ));
  if (failures >= MAX_FAILURES) redirect("/login?error=locked");

  const [user] = await db.select().from(users).where(eq(users.email, email));
  if (!user || !verifyPassword(password, user.passwordHash)) {
    await db.insert(loginFailures).values({ email, ip });
    redirect("/login?error=invalid");
  }

  await db.delete(loginFailures).where(eq(loginFailures.email, email));
  const token = randomBytes(32).toString("hex");
  await db.insert(sessions).values({ token, userId: user.id });
  (await cookies()).set("session", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365 * 10,
  });
  redirect("/");
}

export async function logout() {
  const store = await cookies();
  await db.delete(sessions).where(eq(sessions.token, store.get("session")?.value ?? ""));
  store.delete("session");
  redirect("/login");
}
