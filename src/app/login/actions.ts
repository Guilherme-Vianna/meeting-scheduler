"use server";

import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { verifyPassword } from "@/lib/password";

const MAX_FAILURES = 5;

export async function login(form: FormData) {
  const email = String(form.get("email")).trim().toLowerCase();
  const password = String(form.get("password"));
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] ?? "unknown";

  const [{ failures }] = await sql`
    select count(*)::int as failures from login_failures
    where (email = ${email} or ip = ${ip}) and at > now() - interval '15 minutes'`;
  if (failures >= MAX_FAILURES) redirect("/login?error=locked");

  const [user] = await sql`select id, password_hash from users where email = ${email}`;
  if (!user || !verifyPassword(password, user.password_hash)) {
    await sql`insert into login_failures (email, ip) values (${email}, ${ip})`;
    redirect("/login?error=invalid");
  }

  await sql`delete from login_failures where email = ${email}`;
  const token = randomBytes(32).toString("hex");
  await sql`insert into sessions (token, user_id) values (${token}, ${user.id})`;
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
  await sql`delete from sessions where token = ${store.get("session")?.value ?? ""}`;
  store.delete("session");
  redirect("/login");
}
