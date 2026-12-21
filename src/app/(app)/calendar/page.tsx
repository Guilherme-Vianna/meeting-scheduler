import { buttonVariants } from "@heroui/styles";
import { and, eq, gte, lt } from "drizzle-orm";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/bits";
import { ClassItem } from "@/components/class-item";
import { Choice, Field, FormModal } from "@/components/ui";
import { addClass } from "../actions";
import { requireUser } from "@/lib/auth";
import { classList, fillSchedules } from "@/lib/classes";
import { classes, db, students } from "@/lib/db";
import { DAYS, addDays, fromLocal, today, weekday } from "@/lib/time";

const HOUR = 56;

export default async function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  const user = await requireUser();
  const now = today();
  const { week } = await searchParams;
  const monday = typeof week === "string" ? week : addDays(now, -((weekday(now) + 6) % 7));
  await fillSchedules(user.id);
  const [list, studentList] = await Promise.all([
    classList(user.id, and(gte(classes.startsAt, fromLocal(`${monday}T00:00`)), lt(classes.startsAt, fromLocal(`${addDays(monday, 7)}T00:00`)))),
    db.select({ id: students.id, name: students.name }).from(students).where(eq(students.userId, user.id)).orderBy(students.name),
  ]);

  const days = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(monday, i));
  const hours = list.map((c) => Number(c.local.slice(11, 13)));
  const first = Math.min(7, ...hours);
  const last = Math.max(21, ...list.map((c) => Math.ceil(Number(c.local.slice(11, 13)) + (Number(c.local.slice(14, 16)) + c.minutes) / 60)));
  const range = Array.from({ length: last - first }, (_, i) => first + i);
  const label = new Date(monday).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <>
      <PageHeader title={label} subtitle={`${list.length} classes this week`}>
        <div className="flex items-center gap-2">
          <Link href={`/calendar?week=${addDays(monday, -7)}`} className={buttonVariants({ variant: "tertiary", isIconOnly: true, size: "sm" })} aria-label="Previous week"><ChevronLeft size={18} /></Link>
          <Link href="/calendar" className={buttonVariants({ variant: "tertiary", size: "sm" })}>Today</Link>
          <Link href={`/calendar?week=${addDays(monday, 7)}`} className={buttonVariants({ variant: "tertiary", isIconOnly: true, size: "sm" })} aria-label="Next week"><ChevronRight size={18} /></Link>
          <FormModal title="New class" trigger="New class" action={addClass} size="sm">
            <Choice label="Student" name="studentId" options={studentList.map((s) => [s.id, s.name])} />
            <Field label="When" name="at" type="datetime-local" required />
            <Field label="Subject" name="subject" />
          </FormModal>
        </div>
      </PageHeader>

      <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        <div className="min-w-[760px] rounded-2xl border border-border bg-surface">
          <div className="grid grid-cols-[48px_repeat(7,1fr)] border-b border-border">
            <span />
            {days.map((d) => (
              <div key={d} className={`py-3 text-center ${d === now ? "text-accent" : ""}`}>
                <p className="text-xs font-medium text-muted uppercase">{DAYS[weekday(d)]}</p>
                <p className={`mx-auto mt-0.5 grid size-8 place-items-center rounded-full text-lg font-semibold ${d === now ? "bg-accent text-accent-foreground" : ""}`}>{Number(d.slice(8))}</p>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-[48px_repeat(7,1fr)]" style={{ height: range.length * HOUR }}>
            <div>
              {range.map((h) => (
                <p key={h} className="-translate-y-2 pr-2 text-right text-[11px] text-muted tabular-nums" style={{ height: HOUR }}>{h > first && `${h}:00`}</p>
              ))}
            </div>
            {days.map((d) => (
              <div key={d} className="relative border-l border-separator" style={{ backgroundImage: `repeating-linear-gradient(to bottom, transparent 0 ${HOUR - 1}px, var(--separator) ${HOUR - 1}px ${HOUR}px)` }}>
                {list.filter((c) => c.local.startsWith(d)).map((c) => {
                  const top = (Number(c.local.slice(11, 13)) - first + Number(c.local.slice(14, 16)) / 60) * HOUR;
                  return (
                    <div key={c.id} className="absolute inset-x-1" style={{ top, height: (c.minutes / 60) * HOUR - 2 }}>
                      <ClassItem c={c} google={Boolean(user.google)} calendar />
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
