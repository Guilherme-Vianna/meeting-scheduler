import { CardContent, CardRoot } from "@heroui/react";
import { buttonVariants } from "@heroui/styles";
import { and, eq, sql } from "drizzle-orm";
import { CalendarClock, CalendarPlus, CheckCircle2, Layers } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ClassItem, DoneButton, ShareButton } from "@/components/class-item";
import { Initials, PageHeader, Section } from "@/components/bits";
import { Field, FormModal } from "@/components/ui";
import { addClass, setStatus } from "./actions";
import { requireUser } from "@/lib/auth";
import { classList, fillSchedules, type ClassView } from "@/lib/classes";
import { classes, db, students } from "@/lib/db";
import { DAYS, addDays, local, today, weekday } from "@/lib/time";

function Alert({ icon, tone, children }: { icon: ReactNode; tone: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 p-4">
      <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${tone}`}>{icon}</span>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-2 text-sm">{children}</div>
    </div>
  );
}

function relative(c: ClassView) {
  const min = Math.round((c.startsAt.getTime() - Date.now()) / 60000);
  if (min <= 0) return "Happening now";
  if (min < 60) return `Starts in ${min} min`;
  if (min < 24 * 60) return `Starts in ${Math.floor(min / 60)}h ${min % 60}m`;
  return `${c.day}`;
}

export default async function Today() {
  const user = await requireUser();
  await fillSchedules(user.id);
  const [scheduled, owed, studentRows] = await Promise.all([
    classList(user.id, eq(classes.status, "scheduled")),
    classList(user.id, and(eq(classes.status, "missed"), sql`not exists (select 1 from classes m where m.makeup_of = ${classes.id})`)),
    db.select().from(students).where(eq(students.userId, user.id)),
  ]);

  const awaiting = scheduled.filter((c) => c.past);
  const upcoming = scheduled.filter((c) => !c.past);
  const next = upcoming[0];
  const weekEnd = addDays(today(), 7);
  const week = upcoming.filter((c) => c.local < weekEnd);
  const days = Object.groupBy(week, (c) => c.local.slice(0, 10));

  const overlaps = upcoming.filter((c, i) => i > 0 && upcoming[i - 1].startsAt.getTime() + upcoming[i - 1].minutes * 60000 > c.startsAt.getTime());
  const setup = studentRows.filter((s) => !upcoming.some((c) => c.studentId === s.id));
  const hour = Number(local(new Date()).slice(11, 13));
  const attention = awaiting.length + owed.length + overlaps.length + setup.length;

  return (
    <>
      <PageHeader
        title={`Good ${hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}, ${user.name.split(" ")[0]}`}
        subtitle={`${week.length} classes in the next 7 days${attention ? ` · ${attention} ${attention === 1 ? "thing needs" : "things need"} your attention` : " · all caught up"}`}
      />

      {next ? (
        <CardRoot className="bg-linear-to-br from-accent to-accent-deep text-accent-foreground">
          <CardContent className="flex flex-col gap-5 p-6 md:flex-row md:p-8 md:items-center md:justify-between">
            <div className="flex items-center gap-4">
              <Initials name={next.student} size={56} />
              <div>
                <p className="text-sm font-medium opacity-80">Next class · {relative(next)}</p>
                <p className="font-display text-3xl font-bold">{next.student}</p>
                <p className="opacity-90">{next.day} · {next.time}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 [&_.button]:bg-white/20 [&_.button]:text-current">
              <ShareButton id={next.id} />
            </div>
          </CardContent>
        </CardRoot>
      ) : (
        <CardRoot>
          <CardContent className="flex flex-row items-center justify-between gap-4 p-6">
            <p className="text-muted">No classes coming up. Set a weekly schedule on a student to fill the calendar.</p>
            <Link href="/students" className={buttonVariants({ size: "sm" })}>Students</Link>
          </CardContent>
        </CardRoot>
      )}

      <div className={attention ? "grid gap-x-6 lg:grid-cols-[1fr_340px]" : ""}>
        {attention > 0 && (
          <div className="lg:order-last">
            <Section title="Needs attention">
              <CardRoot className="gap-0 divide-y divide-separator overflow-hidden">
                {awaiting.map((c) => (
                  <Alert key={c.id} icon={<CheckCircle2 size={18} />} tone="bg-accent/12 text-accent">
                    <span className="min-w-0">
                      <b>Did this class happen?</b> {c.student} · {c.day} {c.time.split("–")[0]}
                    </span>
                    <span className="flex gap-2">
                      <DoneButton id={c.id} />
                      <form action={setStatus.bind(null, c.id, "missed")}>
                        <button className={buttonVariants({ size: "sm", variant: "danger-soft" })}>Missed</button>
                      </form>
                    </span>
                  </Alert>
                ))}
                {owed.map((c) => (
                  <Alert key={c.id} icon={<CalendarPlus size={18} />} tone="bg-warning/15 text-warning">
                    <span><b>Make-up owed</b> to {c.student} for {c.day}</span>
                    <FormModal title={`Make-up for ${c.student}`} trigger="Schedule make-up" action={addClass} size="sm" variant="secondary">
                      <input type="hidden" name="studentId" value={c.studentId} />
                      <input type="hidden" name="makeupOf" value={c.id} />
                      <Field label="When" name="at" type="datetime-local" required />
                    </FormModal>
                  </Alert>
                ))}
                {overlaps.map((c) => (
                  <Alert key={c.id} icon={<Layers size={18} />} tone="bg-danger/12 text-danger">
                    <span><b>Overlapping classes</b> on {c.day} at {c.time.split("–")[0]}: {c.student}</span>
                  </Alert>
                ))}
                {setup.map((s) => (
                  <Link key={s.id} href={`/students/${s.id}`} className="block transition-colors hover:bg-default/60">
                    <Alert icon={<CalendarClock size={18} />} tone="bg-default text-foreground">
                      <span><b>{s.name}</b><span className="block text-muted">No upcoming classes</span></span>
                    </Alert>
                  </Link>
                ))}
              </CardRoot>
            </Section>
          </div>
        )}

        <Section title="Next 7 days" action={<Link href="/calendar" className="text-sm font-medium text-accent">Calendar →</Link>}>
          <CardRoot className="gap-0 divide-y divide-separator">
            {week.length === 0 && <p className="p-5 text-muted">Nothing scheduled this week.</p>}
            {Object.entries(days).map(([date, list]) => (
              <div key={date} className="flex gap-3 p-3">
                <div className={`grid h-14 w-12 shrink-0 place-content-center rounded-xl text-center ${date === today() ? "bg-accent text-accent-foreground" : "bg-default"}`}>
                  <span className="text-xs">{DAYS[weekday(date)]}</span>
                  <span className="font-display text-xl leading-6 font-bold">{Number(date.slice(8))}</span>
                </div>
                <div className="min-w-0 flex-1">
                  {list!.map((c) => (
                    <div key={c.id} className="flex min-h-14 items-center gap-2 rounded-lg px-2 hover:bg-default/60">
                      <ClassItem c={c} />
                      <ShareButton id={c.id} compact />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </CardRoot>
        </Section>
      </div>
    </>
  );
}
