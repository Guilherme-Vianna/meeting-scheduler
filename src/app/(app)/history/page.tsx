import { and, desc, eq, lt } from "drizzle-orm";
import Link from "next/link";
import { Initials, PageHeader } from "@/components/bits";
import { ClassItem, StatusChip } from "@/components/class-item";
import { SearchList } from "@/components/search-list";
import { requireUser } from "@/lib/auth";
import { classList, logText } from "@/lib/classes";
import { classes, db, logs, students, syncLogs } from "@/lib/db";
import { getI18n } from "@/lib/lang";
import { dayLabel, time } from "@/lib/time";

export default async function HistoryPage({ searchParams }: PageProps<"/history">) {
  const user = await requireUser();
  const { t, lang } = await getI18n();
  const { view, student } = await searchParams;
  const studentId = Number(student) || undefined;
  const table = view === "sync" ? syncLogs : logs;
  const [studentList, activity, past] = await Promise.all([
    db.select({ id: students.id, name: students.name }).from(students).where(eq(students.userId, user.id)).orderBy(students.name),
    view === "classes"
      ? []
      : db.select({ log: table, student: students.name }).from(table).innerJoin(students, eq(students.id, table.studentId))
          .where(and(eq(students.userId, user.id), studentId ? eq(table.studentId, studentId) : undefined)).orderBy(desc(table.id)).limit(1000),
    view === "classes" ? classList(user.id, and(lt(classes.startsAt, new Date()), studentId ? eq(classes.studentId, studentId) : undefined)) : [],
  ]);
  const items = view === "classes"
    ? past.reverse().map((c) => ({
        id: c.id,
        text: [c.student, c.day, c.time, c.subject, c.topic, c.notes, t(`status_${c.status}`), c.makeupOf && t("makeupNote")].join(" "),
        group: c.day,
        node: (
          <div className="flex items-center gap-3 rounded-lg px-3 hover:bg-default/60">
            <Initials name={c.student} size={32} />
            <ClassItem c={c} />
            {c.makeupOf && <span className="text-xs text-muted">{t("makeupNote")}</span>}
            <StatusChip status={c.status} />
          </div>
        ),
      }))
    : await Promise.all(activity.map(async ({ log, student }) => {
        const text = await logText(log.text);
        const group = dayLabel(log.at, lang);
        return {
          id: log.id,
          text: `${student} ${text} ${group}`,
          group,
          node: (
            <div className="flex items-center gap-3 rounded-lg px-3 py-2">
              <Initials name={student} size={32} />
              <p className="min-w-0 flex-1 text-sm"><b>{student}</b> · {text}</p>
              <span className="text-xs text-muted tabular-nums">{time(log.at)}</span>
            </div>
          ),
        };
      }));
  const link = (v?: string, s?: number) => `/history?${new URLSearchParams({ ...(v && { view: v }), ...(s && { student: String(s) }) })}`;
  const pill = (active: boolean) => `rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${active ? "bg-accent text-accent-foreground" : "bg-default text-muted hover:text-foreground"}`;

  return (
    <>
      <PageHeader title={t("history")} subtitle={t("historyIntro")} />
      <div className="mb-3 flex flex-wrap gap-2">
        <Link href={link(undefined, studentId)} className={pill(view !== "classes" && view !== "sync")}>{t("changes")}</Link>
        <Link href={link("classes", studentId)} className={pill(view === "classes")}>{t("pastClasses")}</Link>
        <Link href={link("sync", studentId)} className={pill(view === "sync")}>{t("syncLog")}</Link>
      </div>
      <div className="mb-6 flex gap-2 overflow-x-auto pb-1">
        <Link href={link(view as string)} className={`shrink-0 ${pill(!studentId)}`}>{t("allStudents")}</Link>
        {studentList.map((s) => <Link key={s.id} href={link(view as string, s.id)} className={`shrink-0 ${pill(studentId === s.id)}`}>{s.name}</Link>)}
      </div>

      <SearchList key={String(view)} label={t("searchHistory")} empty={t(view === "classes" ? "noPast" : view === "sync" ? "noSync" : "nothingRecorded")} className="card gap-0 bg-surface p-2" items={items} />
    </>
  );
}
