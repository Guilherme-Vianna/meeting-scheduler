import { buttonVariants } from "@heroui/styles";
import { and, eq, gte, lt } from "drizzle-orm";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/bits";
import { ClassItem } from "@/components/class-item";
import { DayList } from "@/components/day-list";
import { MeetingModal } from "@/components/meet";
import { Choice } from "@/components/ui";
import { WhenModal } from "@/components/when-modal";
import { addClass } from "../actions";
import { requireUser } from "@/lib/auth";
import { classList, fillSchedules } from "@/lib/classes";
import { classes, db, students } from "@/lib/db";
import { getI18n } from "@/lib/lang";
import { addDays, dayLabel, dayName, fromLocal, monthLabel, today, TZ, weekday } from "@/lib/time";

const HOUR = 56;
const views = ["day", "week", "month", "agenda"] as const;
const monday = (day: string) => addDays(day, -((weekday(day) + 6) % 7));
const firstOf = (day: string) => `${day.slice(0, 7)}-01`;
const link = (view: string, date: string) => `/calendar?view=${view}&date=${date}`;

export default async function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  const user = await requireUser();
  const { t, lang } = await getI18n();
  const now = today();
  const params = await searchParams;
  const view = views.find((v) => v === params.view) ?? "week";
  const date = typeof params.date === "string" ? params.date : now;
  const month = firstOf(date);
  const nextMonth = firstOf(addDays(month, 31));
  const [from, to, previous, next] = {
    day: [date, addDays(date, 1), addDays(date, -1), addDays(date, 1)],
    week: [monday(date), addDays(monday(date), 7), addDays(date, -7), addDays(date, 7)],
    month: [monday(month), addDays(monday(addDays(nextMonth, -1)), 7), firstOf(addDays(month, -1)), nextMonth],
    agenda: [date, addDays(date, 30), addDays(date, -30), addDays(date, 30)],
  }[view];
  await fillSchedules(user.id);
  const [list, studentList] = await Promise.all([
    classList(user.id, and(gte(classes.startsAt, fromLocal(`${from}T00:00`)), lt(classes.startsAt, fromLocal(`${to}T00:00`)))),
    db.select({ id: students.id, name: students.name }).from(students).where(and(eq(students.userId, user.id), eq(students.active, true))).orderBy(students.name),
  ]);

  const days = Array.from({ length: (Date.parse(to) - Date.parse(from)) / 864e5 }, (_, i) => addDays(from, i));
  const byDay = Object.groupBy(list, (c) => c.local.slice(0, 10));
  const count = view === "month" ? list.filter((c) => firstOf(c.local) === month).length : list.length;
  const start = fromLocal(`${date}T00:00`);

  const hours = list.map((c) => Number(c.local.slice(11, 13)));
  const first = Math.min(7, ...hours);
  const last = Math.max(21, ...list.map((c) => Math.ceil(Number(c.local.slice(11, 13)) + (Number(c.local.slice(14, 16)) + c.minutes) / 60)));
  const range = Array.from({ length: last - first }, (_, i) => first + i);
  const columns = { gridTemplateColumns: `2.25rem repeat(${days.length}, minmax(0, 1fr))` };

  return (
    <>
      <PageHeader title={view === "day" ? dayLabel(start, lang) : monthLabel(start, lang)} subtitle={t("classCount", { n: count })}>
        <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto">
          <div className="grid w-full grid-cols-4 rounded-full bg-default p-1 text-center text-sm font-medium sm:w-80">
            {views.map((v) => (
              <Link key={v} href={link(v, date)} aria-current={v === view ? "page" : undefined} className={`rounded-full py-1.5 transition-colors ${v === view ? "bg-surface shadow-sm" : "text-muted hover:text-foreground"}`}>{t(v)}</Link>
            ))}
          </div>
          <Link href={link(view, previous)} className={buttonVariants({ variant: "tertiary", isIconOnly: true, size: "sm" })} aria-label={t("previousPeriod")}><ChevronLeft size={18} /></Link>
          <Link href={link(view, now)} className={buttonVariants({ variant: "tertiary", size: "sm" })}>{t("today")}</Link>
          <Link href={link(view, next)} className={buttonVariants({ variant: "tertiary", isIconOnly: true, size: "sm" })} aria-label={t("nextPeriod")}><ChevronRight size={18} /></Link>
          <div className="ml-auto flex gap-2">
            <MeetingModal userId={user.id} timeZone={TZ} day={view === "day" ? date : undefined} />
            <WhenModal title={t("newClass")} trigger={t("newClass")} action={addClass} day={view === "day" ? date : undefined}>
              <Choice label={t("student")} name="studentId" options={studentList.map((s) => [s.id, s.name])} />
            </WhenModal>
          </div>
        </div>
      </PageHeader>

      {view === "agenda" ? <DayList list={list} /> : view === "month" ? (
        <div className="-mx-2 grid grid-cols-7 gap-px overflow-hidden rounded-2xl border border-border bg-separator md:mx-0">
          {days.slice(0, 7).map((d) => <p key={d} className="bg-surface py-2 text-center text-xs font-medium text-muted">{dayName(weekday(d), lang)}</p>)}
          {days.map((d) => {
            const items = byDay[d] ?? [];
            return (
              <div key={d} className={`min-h-24 p-0.5 sm:min-h-28 sm:p-1 ${firstOf(d) === month ? "bg-surface" : "bg-background"}`}>
                <Link href={link("day", d)} aria-label={dayLabel(fromLocal(`${d}T00:00`), lang)} className="block py-0.5">
                  <span className={`mx-auto grid size-6 place-items-center rounded-full text-xs font-semibold ${d === now ? "bg-accent text-accent-foreground" : firstOf(d) === month ? "" : "text-muted"}`}>{Number(d.slice(8))}</span>
                </Link>
                {items.slice(0, 3).map((c) => <ClassItem key={c.id} c={c} variant="name" />)}
                {items.length > 3 && <Link href={link("day", d)} className="block text-center text-xs font-medium text-muted">+{items.length - 3}</Link>}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="-mx-2 overflow-hidden rounded-2xl border border-border bg-surface md:mx-0">
          <div className="grid border-b border-border" style={columns}>
            <span />
            {days.map((d) => (
              <Link key={d} href={link("day", d)} className={`py-2 text-center sm:py-3 ${d === now ? "text-accent" : ""}`}>
                <p className="text-xs font-medium text-muted">{dayName(weekday(d), lang)}</p>
                <p className={`mx-auto mt-0.5 grid size-8 place-items-center rounded-full text-base font-semibold sm:text-lg ${d === now ? "bg-accent text-accent-foreground" : ""}`}>{Number(d.slice(8))}</p>
              </Link>
            ))}
          </div>
          <div className="grid" style={{ ...columns, height: range.length * HOUR }}>
            <div>
              {range.map((h) => (
                <p key={h} className="-translate-y-2 pr-1 text-right text-[11px] text-muted tabular-nums" style={{ height: HOUR }}>{h > first && `${h}:00`}</p>
              ))}
            </div>
            {days.map((d) => (
              <div key={d} className="relative border-l border-separator" style={{ backgroundImage: `repeating-linear-gradient(to bottom, transparent 0 ${HOUR - 1}px, var(--separator) ${HOUR - 1}px ${HOUR}px)` }}>
                {byDay[d]?.map((c) => {
                  const top = (Number(c.local.slice(11, 13)) - first + Number(c.local.slice(14, 16)) / 60) * HOUR;
                  return (
                    <div key={c.id} className="@container absolute inset-x-px sm:inset-x-1" style={{ top, height: (c.minutes / 60) * HOUR - 2 }}>
                      <ClassItem c={c} variant="week" />
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
