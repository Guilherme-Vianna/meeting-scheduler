"use server";

import type { Draft, Meet } from "@/lib/google-meet";
import { requireUser } from "@/server/services/auth";
import * as google from "@/server/services/google";
import { refresh } from "./form";

export async function saveGoogleAccount(googleEmail: string) {
  const user = await requireUser();
  if (googleEmail === user.googleEmail) return;
  await google.switchGoogleAccount(user.id, googleEmail);
  refresh();
}

export async function listSync() {
  return google.pendingSync((await requireUser()).id);
}

export async function saveSync(results: google.SyncResult[]) {
  await google.saveSync((await requireUser()).id, results);
}

export async function saveMeeting(meet: Meet, draft: Draft) {
  await google.saveMeeting((await requireUser()).id, meet, draft);
}
