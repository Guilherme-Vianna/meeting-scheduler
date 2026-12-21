export const TZ = process.env.APP_TIMEZONE ?? "America/Sao_Paulo";
export const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const format = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: TZ, ...o }).format(d);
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

export const addDays = (day: string, n: number) => new Date(Date.parse(day) + n * 864e5).toISOString().slice(0, 10);
export const weekday = (day: string) => new Date(day).getUTCDay();
export const today = () => local(new Date()).slice(0, 10);

export const time = (d: Date) => format(d, { hour: "2-digit", minute: "2-digit" });
export const dayLabel = (d: Date) => format(d, { weekday: "short", day: "numeric", month: "short" });
export const when = (d: Date) => `${dayLabel(d)} · ${time(d)}`;
export const monthLabel = (d: Date) => format(d, { month: "long", year: "numeric" });
