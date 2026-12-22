"use server";

import { cookies } from "next/headers";
import type { Lang } from "@/lib/i18n";
import { refresh } from "./form";

export async function setLang(lang: Lang) {
  (await cookies()).set("lang", lang, { sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
  refresh();
}
