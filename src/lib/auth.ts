import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sql } from "./db";

export type User = { id: number; email: string };

export async function currentUser() {
  const token = (await cookies()).get("session")?.value;
  if (!token) return null;
  const [user] = await sql<User[]>`
    select u.id, u.email from sessions s join users u on u.id = s.user_id where s.token = ${token}`;
  return user ?? null;
}

export async function requireUser() {
  return (await currentUser()) ?? redirect("/login");
}
