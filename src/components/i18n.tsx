"use client";

import { I18nProvider } from "@heroui/react";
import { createContext, use, useEffect, type ReactNode } from "react";
import { locales, translator, type Lang, type Messages } from "@/lib/i18n";

const Context = createContext<{ lang: Lang; messages: Messages } | null>(null);

export function LangProvider({ lang, messages, children }: { lang: Lang; messages: Messages; children: ReactNode }) {
  useEffect(() => { document.documentElement.lang = locales[lang]; }, [lang]);
  return <Context value={{ lang, messages }}><I18nProvider locale={locales[lang]}>{children}</I18nProvider></Context>;
}

export function useI18n() {
  const { lang, messages } = use(Context)!;
  return { lang, t: translator(messages) };
}
