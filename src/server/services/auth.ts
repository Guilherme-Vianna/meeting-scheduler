import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { hashPassword, verifyPassword } from "@/lib/password";
import * as users from "../data/users";

export { deleteSession as logout, listUsers } from "../data/users";

const MAX_FAILURES = 5;

// Cached per request: the layout and the page share one query
export const currentUser = cache(async () => {
  const token = (await cookies()).get("session")?.value;
  return token ? users.userByToken(token) : null;
});

export async function requireUser() {
  return (await currentUser()) ?? redirect("/login");
}

export async function login(email: string, password: string, ip: string) {
  const [failures, user] = await Promise.all([users.recentFailures(email, ip), users.userByEmail(email)]);
  if (failures >= MAX_FAILURES) return { error: "locked" };
  if (!user || !verifyPassword(password, user.passwordHash)) {
    await users.insertFailure(email, ip);
    return { error: "invalid" };
  }
  const token = randomBytes(32).toString("hex");
  await Promise.all([users.clearFailures(email), users.insertSession(token, user.id)]);
  return { token };
}

export const registerUser = (name: string, email: string, password: string) => users.insertUser({ name, email, passwordHash: hashPassword(password) });

// Logs out every other device. False when the current password is wrong.
export async function changePassword(userId: number, current: string, password: string, token: string) {
  if (!verifyPassword(current, await users.passwordHashOf(userId))) return false;
  await Promise.all([users.setPasswordHash(userId, hashPassword(password)), users.deleteOtherSessions(userId, token)]);
  return true;
}
