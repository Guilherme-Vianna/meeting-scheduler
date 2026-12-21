import { CardContent, CardRoot } from "@heroui/react";
import { and, desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Initials, PageHeader, Section, StudentFields } from "@/components/bits";
import { ClassItem, StatusChip } from "@/components/class-item";
import { ScheduleForm } from "@/components/schedule-form";
import { FormModal } from "@/components/ui";
import { saveStudent } from "../../actions";
import { requireUser } from "@/lib/auth";
import { classList, counts, fillSchedules, monthOf } from "@/lib/classes";
import { classes, db, logs, students } from "@/lib/db";
import { dayLabel, fromLocal, monthLabel, today, when } from "@/lib/time";

export default async function StudentPage({ params }: PageProps<"/students/[id]">) {
  const user = await requireUser();
  const id = Number((await params).id);
  await fillSchedules(user.id);
  const [[s], list, history] = await Promise.all([
    db.select().from(students).where(and(eq(students.id, id), eq(students.userId, user.id))),
    classList(user.id, eq(classes.studentId, id)),
    db.select().from(logs).where(eq(logs.studentId, id)).orderBy(desc(logs.at)).limit(50),
  ]);
  if (!s) notFound();

  const upcoming = list.filter((c) => c.status === "scheduled" && !c.past);
  const past = list.filter((c) => c.past || c.status !== "scheduled").reverse().slice(0, 30);
  const months = Object.entries(Object.groupBy(list.filter((c) => monthOf(c.startsAt) >= monthOf(new Date())), (c) => monthOf(c.startsAt))).slice(0, 2);

  return (
    <>
      <PageHeader title={<span className="flex items-center gap-3"><Initials name={s.name} size={48} />{s.name}</span>}>
        <FormModal title="Edit student" trigger="Edit" action={saveStudent} variant="tertiary" size="sm">
          <StudentFields s={s} />
        </FormModal>
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-3">
        <CardRoot>
          <CardContent className="p-5">
            <p className="text-sm text-muted">Weekly schedule</p>
            <p className="font-display text-2xl font-bold">{s.slots.length ? `${s.slots.length}x per week` : "Not set"}</p>
            <p className="text-sm text-muted">{s.slots.length ? `${s.minutes} min${s.startsOn ? ` · from ${dayLabel(fromLocal(`${s.startsOn}T00:00`))}` : ""}` : "Choose days below"}</p>
          </CardContent>
        </CardRoot>
        {months.map(([month, items]) => {
          const booked = items!.filter((c) => counts(c.status)).length;
          return (
            <CardRoot key={month}>
              <CardContent className="p-5">
                <p className="text-sm text-muted">{monthLabel(items![0].startsAt)}</p>
                <p className="font-display text-2xl font-bold">{booked} <span className="text-base font-medium text-muted">{booked === 1 ? "class" : "classes"}</span></p>
                <p className="text-sm text-muted">{items!.filter((c) => c.status === "done").length} done · {items!.filter((c) => c.status === "missed").length} missed</p>
              </CardContent>
            </CardRoot>
          );
        })}
      </div>

      <Section title="Weekly schedule">
        <CardRoot>
          <CardContent className="p-5">
            <ScheduleForm id={s.id} today={today()} minutes={s.minutes} slots={s.slots} />
          </CardContent>
        </CardRoot>
      </Section>

      <Section title={`Upcoming classes (${upcoming.length})`}>
        <CardRoot>
          <CardContent className="p-2">
            {upcoming.length === 0 && <p className="p-3 text-muted">No upcoming classes.</p>}
            {upcoming.map((c) => (
              <div key={c.id} className="flex items-center gap-2 rounded-lg px-3 hover:bg-default/60">
                <span className="w-24 shrink-0 text-sm text-muted">{c.day}</span>
                <ClassItem c={c} />
              </div>
            ))}
          </CardContent>
        </CardRoot>
      </Section>

      <div className="grid gap-x-6 md:grid-cols-2">
        <Section title="Past classes">
          <CardRoot>
            <CardContent className="p-2">
              {past.length === 0 && <p className="p-3 text-muted">No past classes yet.</p>}
              {past.map((c) => (
                <div key={c.id} className="flex items-center gap-2 rounded-lg px-3 hover:bg-default/60">
                  <span className="w-24 shrink-0 text-sm text-muted">{c.day}</span>
                  <ClassItem c={c} />
                  <StatusChip status={c.status} />
                </div>
              ))}
            </CardContent>
          </CardRoot>
        </Section>
        <Section title="Activity">
          <ol className="relative ml-2 border-l border-border">
            {history.map((h) => (
              <li key={h.id} className="mb-4 ml-4">
                <span className="absolute -left-1.5 mt-1.5 size-3 rounded-full border-2 border-background bg-accent" />
                <p className="text-sm">{h.text}</p>
                <p className="text-xs text-muted">{when(h.at)}</p>
              </li>
            ))}
          </ol>
        </Section>
      </div>
    </>
  );
}
