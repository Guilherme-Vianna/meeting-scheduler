import { CardContent, CardRoot, Input } from "@heroui/react";
import { buttonVariants } from "@heroui/styles";
import { and, desc, eq } from "drizzle-orm";
import { MessageCircle } from "lucide-react";
import { notFound } from "next/navigation";
import { Initials, PageHeader, Section, StudentFields } from "@/components/bits";
import { ClassItem, StatusChip } from "@/components/class-item";
import { Choice, Field, FormModal, Submit } from "@/components/ui";
import { saveSchedule, saveStudent } from "../../actions";
import { requireUser } from "@/lib/auth";
import { classList, counts, fillSchedules, monthOf } from "@/lib/classes";
import { classes, db, logs, plans, students } from "@/lib/db";
import { DAYS, monthLabel, when } from "@/lib/time";

export default async function StudentPage({ params }: PageProps<"/students/[id]">) {
  const user = await requireUser();
  const id = Number((await params).id);
  await fillSchedules(user.id);
  const [[s], planList, list, history] = await Promise.all([
    db.select().from(students).where(and(eq(students.id, id), eq(students.userId, user.id))),
    db.select().from(plans).where(eq(plans.userId, user.id)).orderBy(plans.lessons),
    classList(user.id, eq(classes.studentId, id)),
    db.select().from(logs).where(eq(logs.studentId, id)).orderBy(desc(logs.at)).limit(50),
  ]);
  if (!s) notFound();

  const plan = planList.find((p) => p.id === s.planId);
  const upcoming = list.filter((c) => c.status === "scheduled" && !c.past);
  const past = list.filter((c) => c.past || c.status !== "scheduled").reverse().slice(0, 30);
  const months = Object.entries(Object.groupBy(list.filter((c) => monthOf(c.startsAt) >= monthOf(new Date())), (c) => monthOf(c.startsAt))).slice(0, 2);
  const google = Boolean(user.google);

  return (
    <>
      <PageHeader
        title={s.name}
        subtitle={<span className="flex items-center gap-2">{s.email} · {s.phone}</span>}
      >
        <div className="flex gap-2">
          <a href={`https://wa.me/${s.phone.replace(/\D/g, "")}`} target="_blank" className={buttonVariants({ variant: "secondary", size: "sm" })}><MessageCircle size={16} /> Chat</a>
          <FormModal title="Edit student" trigger="Edit" action={saveStudent} variant="tertiary" size="sm">
            <StudentFields s={s} />
          </FormModal>
        </div>
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-3">
        <CardRoot>
          <CardContent className="flex flex-row items-center gap-3 p-5">
            <Initials name={s.name} size={48} />
            <div>
              <p className="text-sm text-muted">Plan</p>
              <p className="font-semibold">{plan ? `${plan.name} · ${plan.lessons}/month` : "No plan"}</p>
            </div>
          </CardContent>
        </CardRoot>
        {months.map(([month, items]) => {
          const booked = items!.filter((c) => counts(c.status)).length;
          return (
            <CardRoot key={month}>
              <CardContent className="p-5">
                <p className="text-sm text-muted">{monthLabel(items![0].startsAt)}</p>
                <p className="text-2xl font-bold">{booked}{plan && <span className="text-base font-medium text-muted"> / {plan.lessons} lessons</span>}</p>
                <p className="text-sm text-muted">{items!.filter((c) => c.status === "done").length} done · {items!.filter((c) => c.status === "missed").length} missed</p>
                {plan && <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-default"><div className="h-full rounded-full bg-accent transition-all" style={{ width: `${Math.min(100, (booked / plan.lessons) * 100)}%` }} /></div>}
              </CardContent>
            </CardRoot>
          );
        })}
      </div>

      <Section title="Plan and weekly schedule">
        <CardRoot>
          <CardContent className="p-5">
            <form action={saveSchedule} className="grid gap-6 md:grid-cols-2">
              <input type="hidden" name="id" value={s.id} />
              <div className="flex flex-col gap-4">
                <Choice label="Plan" name="planId" options={planList.map((p) => [p.id, `${p.name} · ${p.lessons} lessons/month`])} defaultValue={s.planId} />
                <Field label="Class length (minutes)" name="minutes" type="number" defaultValue={String(s.minutes)} required />
                <div className="flex flex-col gap-1.5">
                  <p className="text-sm font-medium">Days and times</p>
                  {DAYS.map((day, i) => {
                    const slot = s.slots.find((x) => x.day === i);
                    return (
                      <label key={day} className="flex items-center gap-3 rounded-lg px-1 has-checked:bg-accent/8">
                        <input type="checkbox" name={`on${i}`} defaultChecked={Boolean(slot)} className="size-4 accent-(--accent)" />
                        <span className="w-10 text-sm font-medium">{day}</span>
                        <Input type="time" name={`time${i}`} defaultValue={slot?.time ?? "19:00"} className="max-w-36" />
                      </label>
                    );
                  })}
                </div>
              </div>
              <div className="flex flex-col gap-4">
                <Field label="Subjects, one per class, in order" name="subjects" multiline defaultValue={s.subjects.join("\n")} placeholder={"Greetings and introductions\nPresent simple\nDaily routine"} />
                <p className="text-sm text-muted">Classes repeat every week until you change this. Saving rebuilds upcoming classes; moved, extra and make-up classes stay as they are.</p>
                <Submit className="self-start">Save schedule</Submit>
              </div>
            </form>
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
                <ClassItem c={c} google={google} />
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
                  <ClassItem c={c} google={google} />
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
