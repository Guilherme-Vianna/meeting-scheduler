import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { db, users } from "@/lib/db";
import { consentUrl, exchangeCode } from "@/lib/google";

export async function GET(req: NextRequest) {
  const user = await requireUser();
  const back = `${req.nextUrl.origin}/google`;
  const code = req.nextUrl.searchParams.get("code");
  if (!code) redirect(consentUrl(back));
  const googleToken = await exchangeCode(code, back);
  await db.update(users).set({ googleToken }).where(eq(users.id, user.id));
  redirect("/settings");
}
