import { CardContent, CardRoot } from "@heroui/react";
import { buttonVariants } from "@heroui/styles";
import { and, eq, gte, sql } from "drizzle-orm";
import { AlertTriangle, CalendarClock, CalendarPlus, CheckCircle2, Layers, Video } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ClassItem, DoneButton, ShareButton } from "@/components/class-item";
import { Initials, PageHeader, Section } from "@/components/bits";
import { Field, FormModal } from "@/components/ui";
import { addClass, setStatus } from "./actions";
import { requireUser } from "@/lib/auth";
import { classList, counts, fillSchedules, monthOf, type ClassView } from "@/lib/classes";
import { classes, db, plans, students } from "@/lib/db";
import { addDays, fromLocal, local, monthLabel, today } from "@/lib/time";

function Alert({ icon, tone, children }: { icon: ReactNode; tone: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3">
      <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${tone}`}>{icon}</span>
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2">{children}</div>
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
  const monthStart = fromLocal(`${today().slice(0, 7)}-01T00:00`);
  const [scheduled, owed, month, studentRows] = await Promise.all([
    classList(user.id, eq(classes.status, "scheduled")),
    classList(user.id, and(eq(classes.status, "missed"), sql`not exists (select 1 from classes m where m.makeup_of = ${classes.id})`)),
    classList(user.id, gte(classes.startsAt, monthStart)),
    db.select({ s: students, lessons: plans.lessons }).from(students).leftJoin(plans, eq(plans.id, students.planId)).where(eq(students.userId, user.id)),
  ]);

  const google = Boolean(user.google);
  const awaiting = scheduled.filter((c) => c.past);
  const upcoming = scheduled.filter((c) => !c.past);
  const next = upcoming[0];
  const weekEnd = addDays(today(), 7);
  const week = upcoming.filter((c) => c.local < weekEnd);
  const days = Object.groupBy(week, (c) => c.day);
  const thisMonth = monthOf(new Date());

  const noSubject = Object.entries(Object.groupBy(upcoming.slice(0, 40).filter((c) => !c.subject), (c) => c.student));
  const overlaps = upcoming.filter((c, i) => i > 0 && upcoming[i - 1].startsAt.getTime() + upcoming[i - 1].minutes * 60000 > c.startsAt.getTime());
  const idle = studentRows.filter(({ s }) => !upcoming.some((c) => c.studentId === s.id));
  const unused = studentRows.flatMap(({ s, lessons }) => {
    const used = month.filter((c) => c.studentId === s.id && counts(c.status) && monthOf(c.startsAt) === thisMonth).length;
    return lessons && used < lessons ? [{ s, left: lessons - used }] : [];
  });
  const hour = Number(local(new Date()).slice(11, 13));
  const attention = awaiting.length + owed.length + noSubject.length + overlaps.length + idle.length + unused.length;

  return (
    <>
      <PageHeader
        title={`Good ${hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}, ${user.name.split(" ")[0]}`}
        subtitle={`${week.length} classes in the next 7 days${attention ? ` · ${attention} things need your attention` : " · all caught up"}`}
      />

      {next ? (
        <CardRoot className="overflow-hidden bg-accent text-accent-foreground">
          <CardContent className="flex flex-col gap-5 p-6 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-4">
              <Initials name={next.student} size={56} />
              <div>
                <p className="text-sm font-medium opacity-80">Next class · {relative(next)}</p>
                <p className="text-2xl font-bold">{next.student}</p>
                <p className="opacity-90">{next.day} · {next.time}{next.subject && ` · ${next.subject}`}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 [&_.button]:bg-white/20 [&_.button]:text-current">
              {next.meetLink && <a href={next.meetLink} target="_blank" className={buttonVariants({ size: "sm" })}><Video size={16} /> Join Meet</a>}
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

      {attention > 0 && (
        <Section title="Needs attention">
          <div className="flex flex-col gap-2">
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
                <span><b>Make-up owed</b> to {c.student} for {c.day}{c.subject && ` · ${c.subject}`}</span>
                <FormModal title={`Make-up for ${c.student}`} trigger="Schedule make-up" action={addClass} size="sm" variant="secondary">
                  <input type="hidden" name="studentId" value={c.studentId} />
                  <input type="hidden" name="makeupOf" value={c.id} />
                  <Field label="When" name="at" type="datetime-local" required />
                  <Field label="Subject" name="subject" defaultValue={c.subject} />
                </FormModal>
              </Alert>
            ))}
            {overlaps.map((c) => (
              <Alert key={c.id} icon={<Layers size={18} />} tone="bg-danger/12 text-danger">
                <span><b>Overlapping classes</b> on {c.day} at {c.time.split("–")[0]}: {c.student}</span>
              </Alert>
            ))}
            {unused.map(({ s, left }) => (
              <Alert key={s.id} icon={<CalendarClock size={18} />} tone="bg-default text-foreground">
                <span><b>{s.name}</b> has {left} unused {left === 1 ? "lesson" : "lessons"} in {monthLabel(new Date())}</span>
                <Link href={`/students/${s.id}`} className={buttonVariants({ size: "sm", variant: "tertiary" })}>Open</Link>
              </Alert>
            ))}
            {noSubject.map(([name, list]) => (
              <Alert key={name} icon={<AlertTriangle size={18} />} tone="bg-default text-foreground">
                <span><b>{name}</b>: {list!.length} upcoming {list!.length === 1 ? "class has" : "classes have"} no subject</span>
                <Link href={`/students/${list![0].studentId}`} className={buttonVariants({ size: "sm", variant: "tertiary" })}>Add subjects</Link>
              </Alert>
            ))}
            {idle.map(({ s }) => (
              <Alert key={s.id} icon={<CalendarClock size={18} />} tone="bg-default text-foreground">
                <span><b>{s.name}</b> has no upcoming classes</span>
                <Link href={`/students/${s.id}`} className={buttonVariants({ size: "sm", variant: "tertiary" })}>Set schedule</Link>
              </Alert>
            ))}
          </div>
        </Section>
      )}

      <Section title="Next 7 days" action={<Link href="/calendar" className="text-sm font-medium text-accent">Calendar →</Link>}>
        {week.length === 0 && <p className="text-muted">Nothing scheduled this week.</p>}
        <div className="flex flex-col gap-4">
          {Object.entries(days).map(([day, list]) => (
            <CardRoot key={day}>
              <CardContent className="p-2">
                <p className="px-3 pt-2 pb-1 text-sm font-semibold">{day}</p>
                {list!.map((c) => (
                  <div key={c.id} className="flex items-center gap-2 rounded-lg px-3 hover:bg-default/60">
                    <ClassItem c={c} google={google} />
                    <ShareButton id={c.id} compact />
                  </div>
                ))}
              </CardContent>
            </CardRoot>
          ))}
        </div>
      </Section>
    </>
  );
}
