import { cookies, headers } from "next/headers";
import { cache } from "react";
import en from "@/messages/en";
import es from "@/messages/es";
import pt from "@/messages/pt";
import { translate, type Lang } from "./i18n";

export const messages = { pt, en, es };
const isLang = (s = ""): s is Lang => Object.hasOwn(messages, s);

// Language picked in Settings, or else the browser's
export const getI18n = cache(async () => {
  const saved = (await cookies()).get("lang")?.value;
  const browser = ((await headers()).get("accept-language") ?? "").split(",").map((l) => l.trim().slice(0, 2).toLowerCase());
  const lang = [saved, ...browser].find(isLang) ?? "en";
  return { lang, messages: messages[lang], t: translate(messages[lang]) };
});
