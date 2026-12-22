"use server";

import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Draft } from "@/server/data/google-api";
import { requireUser } from "@/server/services/auth";
import * as google from "@/server/services/google";
import { refresh } from "./form";

// Only `change` can replace the account in use
export async function connectGoogle(change: boolean) {
  const user = await requireUser();
  const origin = (await headers()).get("origin");
  const state = randomBytes(16).toString("hex") + (change ? "change" : "");
  (await cookies()).set("google_state", state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 600 });
  redirect(google.authUrl(`${origin}/api/google`, state, change ? null : user.googleEmail));
}

export async function disconnectGoogle() {
  await google.disconnect((await requireUser()).id);
  refresh();
}

export async function createMeeting(id: string, draft: Draft, changed: boolean) {
  return google.createMeeting((await requireUser()).id, id, draft, changed);
}
