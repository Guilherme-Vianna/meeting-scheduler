import type { Key } from "@/lib/i18n";
import { getI18n } from "@/lib/lang";
import { dayLabel, dayName, when } from "@/lib/time";
import { insertLog } from "../data/logs";
import type { Slot } from "../data/schema";

export { listActivity, studentLogs } from "../data/logs";

// Logs keep the message key and its values, so History reads in the current language. Older rows are plain text.
type LogVars = { at?: Date; from?: Date; to?: Date; start?: Date; minutes?: number; slots?: Slot[] };
export const log = (studentId: number, key: Key, vars: LogVars = {}) => insertLog(studentId, JSON.stringify([key, vars]));

export async function logText(text: string) {
  if (!text.startsWith("[")) return text;
  const { t, lang } = await getI18n();
  const [key, { slots, start, minutes, ...dates }] = JSON.parse(text);
  return t(key, {
    minutes,
    slots: slots?.map((s: Slot) => `${dayName(s.day, lang)} ${s.time}`).join(", ") || t("noFixedDays"),
    start: start && dayLabel(new Date(start), lang),
    ...Object.fromEntries(Object.entries(dates).map(([k, d]) => [k, when(new Date(d as string), lang)])),
  });
}
