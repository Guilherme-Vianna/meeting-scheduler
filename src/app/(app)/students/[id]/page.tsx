import { CardContent, CardRoot } from "@heroui/react";
import { and, desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Initials, PageHeader, Section } from "@/components/bits";
import { StudentFields } from "@/components/student-fields";
import { ClassItem, ClassRow, MakeupList, StatusChip } from "@/components/class-item";
import { ShareCalendar } from "@/components/meet";
import { ScheduleForm } from "@/components/schedule-form";
import { FormModal, Submit } from "@/components/ui";
import { saveStudent, setActive } from "../../actions";
import { requireUser } from "@/lib/auth";
import { classList, counts, fillSchedules, logText, monthOf } from "@/lib/classes";
import { classes, db, logs, students, type Status } from "@/lib/db";
import { getI18n } from "@/lib/lang";
import { addDays, dayLabel, dayName, fromLocal, monthLabel, today, weekday, when } from "@/lib/time";

export default async function StudentPage({ params }: PageProps<"/students/[id]">) {
  const user = await requireUser();
  const { t, lang } = await getI18n();
  const id = Number((await params).id);
  await fillSchedules(user.id);
  const [[s], list, history] = await Promise.all([
    db.select().from(students).where(and(eq(students.id, id), eq(students.userId, user.id))),
    classList(user.id, eq(classes.studentId, id)),
    db.select().from(logs).where(eq(logs.studentId, id)).orderBy(desc(logs.at)).limit(50),
  ]);
  if (!s) notFound();

  const now = today();
  const upcoming = list.filter((c) => c.status === "scheduled" && !c.past);
  const numbered = list.filter((c) => counts(c.status));
  const credits = list.filter((c) => c.status === "makeup" && !list.some((m) => m.makeupOf === c.id));
  const past = list.filter((c) => c.past || c.status !== "scheduled").reverse().slice(0, 30);
  const months = Object.entries(Object.groupBy(list.filter((c) => monthOf(c.startsAt) >= monthOf(new Date())), (c) => monthOf(c.startsAt))).slice(0, 2);

  return (
    <>
      <PageHeader title={<span className="flex items-center gap-3"><Initials name={s.name} size={48} />{s.name}</span>} subtitle={[!s.active && t("inactive"), s.phone, s.email].filter(Boolean).join(" · ")}>
        <div className="flex flex-wrap gap-2">
          {s.active && <ShareCalendar path={`/c/${s.shareToken}`} phone={s.phone} />}
          <FormModal title={t("editStudent")} trigger={t("edit")} action={saveStudent} variant="tertiary" size="sm">
            <StudentFields s={s} />
          </FormModal>
          <form action={setActive.bind(null, s.id, !s.active)}><Submit variant={s.active ? "danger-soft" : "primary"} size="sm">{t(s.active ? "deactivate" : "activate")}</Submit></form>
        </div>
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-3">
        <CardRoot>
          <CardContent className="p-5">
            <p className="text-sm text-muted">{t("weeklySchedule")}</p>
            <p className="font-display text-2xl font-bold">{s.slots.length ? t("timesPerWeek", { n: s.slots.length }) : t("notSet")}</p>
            <p className="text-sm text-muted">{s.slots.length ? `${s.minutes} min${s.startsOn ? ` · ${t("since", { when: dayLabel(fromLocal(`${s.startsOn}T00:00`), lang) })}` : ""}` : t("chooseDays")}</p>
          </CardContent>
        </CardRoot>
        {months.map(([month, items]) => {
          const total = (status: Status) => items!.filter((c) => c.status === status).length;
          const booked = items!.filter((c) => counts(c.status)).length;
          return (
            <CardRoot key={month}>
              <CardContent className="p-5">
                <p className="text-sm text-muted">{monthLabel(items![0].startsAt, lang)}</p>
                <p className="font-display text-2xl font-bold">{booked} <span className="text-base font-medium text-muted">{t("classWord", { n: booked })}</span></p>
                <p className="text-sm text-muted">{t("monthStats", { done: total("done"), missed: total("missed"), makeup: total("makeup") })}</p>
              </CardContent>
            </CardRoot>
          );
        })}
      </div>

      <Section title={t("weeklySchedule")}>
        <CardRoot>
          <CardContent className="p-5">
            <ScheduleForm id={s.id} today={now} minutes={s.minutes} slots={s.slots} />
          </CardContent>
        </CardRoot>
      </Section>

      <Section title={t("makeupsToSchedule", { n: credits.length })}>
        <MakeupList credits={credits} />
      </Section>

      <Section title={t("upcomingClasses", { n: upcoming.length })} action={upcoming[0] && <p className="text-sm text-muted">{t("next", { when: when(upcoming[0].startsAt, lang) })}</p>}>
        {upcoming.length === 0 && <p className="text-muted">{t("noUpcoming")}</p>}
        <div className="grid items-start gap-3 md:grid-cols-2">
          {Object.entries(Object.groupBy(upcoming, (c) => c.local.slice(0, 7))).map(([month, items]) => (
            <CardRoot key={month}>
              <CardContent className="p-3 sm:p-5">
                <p className="mb-3 font-semibold">{monthLabel(items![0].startsAt, lang)}</p>
                <div className="grid grid-cols-7 gap-1 text-center">
                  {[1, 2, 3, 4, 5, 6, 0].map((d) => <p key={d} className="text-xs text-muted">{dayName(d, lang)}</p>)}
                  {Array.from({ length: new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).getUTCDate() }, (_, i) => {
                    const day = addDays(`${month}-01`, i);
                    const dayClasses = items!.filter((c) => c.local.startsWith(day));
                    return (
                      <div key={day} className="min-h-12 py-1" style={i === 0 ? { gridColumnStart: ((weekday(day) + 6) % 7) + 1 } : undefined}>
                        <p className={`text-sm tabular-nums ${day === now ? "font-bold text-accent" : dayClasses.length ? "font-semibold" : "text-muted"}`}>{i + 1}</p>
                        {dayClasses.map((c) => <ClassItem key={c.id} c={c} variant="month" />)}
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </CardRoot>
          ))}
        </div>
        {upcoming.length > 0 && (
          <CardRoot className="mt-3 gap-0 divide-y divide-separator p-2">
            {upcoming.map((c) => (
              <div key={c.id} className="py-1">
                <ClassRow c={c} title={`${t("classNumber", { number: numbered.indexOf(c) + 1 })} · ${c.day}`} />
              </div>
            ))}
          </CardRoot>
        )}
      </Section>

      <div className="grid grid-cols-1 gap-x-6 md:grid-cols-2">
        <Section title={t("pastClasses")}>
          <CardRoot>
            <CardContent className="p-2">
              {past.length === 0 && <p className="p-3 text-muted">{t("noPast")}</p>}
              {past.map((c) => (
                <div key={c.id} className="flex items-center gap-2 rounded-lg px-2 hover:bg-default/60">
                  <span className="w-20 shrink-0 text-sm text-muted">{c.day}</span>
                  <ClassItem c={c} />
                  <StatusChip status={c.status} />
                </div>
              ))}
            </CardContent>
          </CardRoot>
        </Section>
        <Section title={t("activity")}>
          <ol className="relative ml-2 border-l border-border">
            {history.map((h) => (
              <li key={h.id} className="mb-4 ml-4">
                <span className="absolute -left-1.5 mt-1.5 size-3 rounded-full border-2 border-background bg-accent" />
                <p className="text-sm">{logText(h.text)}</p>
                <p className="text-xs text-muted">{when(h.at, lang)}</p>
              </li>
            ))}
          </ol>
        </Section>
      </div>
    </>
  );
}
