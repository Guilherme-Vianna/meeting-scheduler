import { locales, type Lang } from "./i18n";

export const TZ = process.env.APP_TIMEZONE ?? "America/Sao_Paulo";

const parts = (d: Date) =>
  Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  );

// "YYYY-MM-DDTHH:MM" wall clock time in TZ
export function local(d: Date) {
  const p = parts(d);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export function fromLocal(s: string) {
  const guess = new Date(s + "Z");
  return new Date(2 * guess.getTime() - new Date(local(guess) + "Z").getTime());
}

export const monthOf = (d: Date) => local(d).slice(0, 7);
export const addDays = (day: string, n: number) => new Date(Date.parse(day) + n * 864e5).toISOString().slice(0, 10);
export const weekday = (day: string) => new Date(day).getUTCDay();
export const today = () => local(new Date()).slice(0, 10);

const format = (d: Date, lang: Lang, o: Intl.DateTimeFormatOptions) => {
  const s = new Intl.DateTimeFormat(locales[lang], { timeZone: TZ, ...o }).format(d).replace(/\.|-feira/g, "");
  return s[0].toUpperCase() + s.slice(1);
};

export const time = (d: Date) => local(d).slice(11);
export const dayName = (day: number, lang: Lang, length: "short" | "long" = "short") => format(new Date(Date.UTC(2023, 0, 1 + day)), lang, { weekday: length, timeZone: "UTC" });
export const dayLabel = (d: Date, lang: Lang) => `${format(d, lang, { weekday: "short" })} ${format(d, lang, { day: "numeric" })} ${format(d, lang, { month: "short" })}`;
export const when = (d: Date, lang: Lang) => `${dayLabel(d, lang)} · ${time(d)}`;
export const monthLabel = (d: Date, lang: Lang) => format(d, lang, { month: "long", year: "numeric" });
