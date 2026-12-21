import { CardContent, CardRoot } from "@heroui/react";
import { buttonVariants } from "@heroui/styles";
import { and, eq, sql } from "drizzle-orm";
import { CalendarClock, Layers } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ClassItem, MakeupList, MarkButtons, ShareButton } from "@/components/class-item";
import { Initials, PageHeader, Section } from "@/components/bits";
import { requireUser } from "@/lib/auth";
import { classList, fillSchedules } from "@/lib/classes";
import { classes, db, students } from "@/lib/db";
import { getI18n } from "@/lib/lang";
import { addDays, dayName, local, today, weekday } from "@/lib/time";

function Alert({ icon, tone, children }: { icon: ReactNode; tone: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 p-4">
      <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${tone}`}>{icon}</span>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-2 text-sm">{children}</div>
    </div>
  );
}

export default async function Today() {
  const user = await requireUser();
  const { t, lang } = await getI18n();
  await fillSchedules(user.id);
  const [scheduled, owed, studentRows] = await Promise.all([
    classList(user.id, eq(classes.status, "scheduled")),
    classList(user.id, and(eq(classes.status, "makeup"), eq(students.active, true), sql`not exists (select 1 from classes m where m.makeup_of = ${classes.id})`)),
    db.select().from(students).where(and(eq(students.userId, user.id), eq(students.active, true))),
  ]);

  const pending = scheduled.filter((c) => c.past);
  const upcoming = scheduled.filter((c) => !c.past);
  const next = upcoming[0];
  const min = next ? Math.round((next.startsAt.getTime() - new Date().getTime()) / 60000) : 0;
  const starts = min <= 0 ? t("happeningNow") : min < 60 ? t("startsInMin", { m: min }) : min < 24 * 60 ? t("startsInHours", { h: Math.floor(min / 60), m: min % 60 }) : next.day;
  const weekEnd = addDays(today(), 7);
  const week = upcoming.filter((c) => c.local < weekEnd);
  const days = Object.groupBy(week, (c) => c.local.slice(0, 10));

  const overlaps = upcoming.filter((c, i) => i > 0 && upcoming[i - 1].startsAt.getTime() + upcoming[i - 1].minutes * 60000 > c.startsAt.getTime());
  const setup = studentRows.filter((s) => !upcoming.some((c) => c.studentId === s.id));
  const hour = Number(local(new Date()).slice(11, 13));
  const attention = overlaps.length + setup.length;

  return (
    <>
      <PageHeader
        title={t(hour < 12 ? "goodMorning" : hour < 18 ? "goodAfternoon" : "goodEvening", { name: user.name.split(" ")[0] })}
        subtitle={[
          t("weekCount", { n: week.length }),
          pending.length && t("pendingCount", { n: pending.length }),
          owed.length && t("makeupCount", { n: owed.length }),
          attention && t("attentionCount", { n: attention }),
          !pending.length && !owed.length && !attention && t("caughtUp"),
        ].filter(Boolean).join(" · ")}
      />

      {next ? (
        <CardRoot className="bg-linear-to-br from-accent to-accent-deep text-accent-foreground">
          <CardContent className="flex flex-col gap-5 p-6 md:flex-row md:p-8 md:items-center md:justify-between">
            <div className="flex items-center gap-4">
              <Initials name={next.student} size={56} />
              <div>
                <p className="text-sm font-medium opacity-80">{t("nextClass")} · {starts}</p>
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
            <p className="text-muted">{t("noneComing")}</p>
            <Link href="/students" className={buttonVariants({ size: "sm" })}>{t("students")}</Link>
          </CardContent>
        </CardRoot>
      )}

      <Section title={t("pendingClasses", { n: pending.length })}>
        {pending.length === 0 ? (
          <p className="text-sm text-muted">{t("nothingPending")}</p>
        ) : (
          <CardRoot className="gap-0 divide-y divide-separator border-warning/50 p-0">
            {pending.map((c) => (
              <div key={c.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="w-24 shrink-0 text-sm font-medium text-warning">{c.day}</span>
                  <ClassItem c={c} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <MarkButtons c={c} />
                </div>
              </div>
            ))}
          </CardRoot>
        )}
      </Section>

      <Section title={t("makeupsToSchedule", { n: owed.length })}>
        <MakeupList credits={owed} showStudent />
      </Section>

      <div className={attention ? "grid gap-x-6 lg:grid-cols-[1fr_340px]" : ""}>
        {attention > 0 && (
          <div className="lg:order-last">
            <Section title={t("needsAttention")}>
              <CardRoot className="gap-0 divide-y divide-separator overflow-hidden">
                {overlaps.map((c) => (
                  <Alert key={c.id} icon={<Layers size={18} />} tone="bg-danger/12 text-danger">
                    <span><b>{t("overlapping")}</b> {c.day} · {c.time.split("–")[0]} · {c.student}</span>
                  </Alert>
                ))}
                {setup.map((s) => (
                  <Link key={s.id} href={`/students/${s.id}`} className="block transition-colors hover:bg-default/60">
                    <Alert icon={<CalendarClock size={18} />} tone="bg-default text-foreground">
                      <span><b>{s.name}</b><span className="block text-muted">{t("noUpcoming")}</span></span>
                    </Alert>
                  </Link>
                ))}
              </CardRoot>
            </Section>
          </div>
        )}

        <Section title={t("next7")} action={<Link href="/calendar" className="text-sm font-medium text-accent">{t("calendar")} →</Link>}>
          <CardRoot className="gap-0 divide-y divide-separator">
            {week.length === 0 && <p className="p-5 text-muted">{t("nothingThisWeek")}</p>}
            {Object.entries(days).map(([date, list]) => (
              <div key={date} className="flex gap-3 p-3">
                <div className={`grid h-14 w-12 shrink-0 place-content-center rounded-xl text-center ${date === today() ? "bg-accent text-accent-foreground" : "bg-default"}`}>
                  <span className="text-xs">{dayName(weekday(date), lang)}</span>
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
