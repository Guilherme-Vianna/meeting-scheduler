import { cookies, headers } from "next/headers";
import { cache } from "react";
import en from "@/messages/en";
import es from "@/messages/es";
import pt from "@/messages/pt";
import { translator, type Lang } from "./i18n";

const all = { pt, en, es };
const isLang = (s = ""): s is Lang => Object.hasOwn(all, s);

// Language picked in Settings, or else the browser's
export const getI18n = cache(async () => {
  const saved = (await cookies()).get("lang")?.value;
  const browser = ((await headers()).get("accept-language") ?? "").split(",").map((l) => l.trim().slice(0, 2).toLowerCase());
  const lang = [saved, ...browser].find(isLang) ?? "en";
  return { lang, messages: all[lang], t: translator(all[lang]) };
});
