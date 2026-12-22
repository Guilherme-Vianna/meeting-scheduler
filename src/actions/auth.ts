"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import * as auth from "@/server/services/auth";
import { text } from "./form";

export async function login(form: FormData) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] ?? "unknown";
  const { token, error } = await auth.login(text(form, "email").toLowerCase(), String(form.get("password")), ip);
  if (!token) redirect(`/login?error=${error}`);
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
  await auth.logout(store.get("session")?.value ?? "");
  store.delete("session");
  redirect("/login");
}

export async function register(form: FormData) {
  await auth.requireUser();
  const email = text(form, "email").toLowerCase();
  const created = await auth.registerUser(text(form, "name"), email, String(form.get("password")));
  redirect(`/users?${created ? "created" : "exists"}=${encodeURIComponent(email)}`);
}

export async function changePassword(form: FormData) {
  const { id } = await auth.requireUser();
  const password = String(form.get("new"));
  if (password !== form.get("repeat")) redirect("/settings?password=mismatch");
  const changed = await auth.changePassword(id, String(form.get("current")), password, (await cookies()).get("session")!.value);
  redirect(`/settings?password=${changed ? "changed" : "wrong"}`);
}
