import Link from "next/link";
import { Initials, PageHeader } from "@/components/bits";
import { ClassItem, StatusChip } from "@/components/class-item";
import { SearchList } from "@/components/search-list";
import { requireUser } from "@/server/services/auth";
import { getI18n } from "@/lib/lang";
import { dayLabel, time } from "@/lib/time";
import { classList } from "@/server/services/class-list";
import { listActivity, logText } from "@/server/services/history";
import { studentNames } from "@/server/services/students";

export default async function HistoryPage({ searchParams }: PageProps<"/history">) {
  const user = await requireUser();
  const { t, lang } = await getI18n();
  const { view, student } = await searchParams;
  const studentId = Number(student) || undefined;
  const [studentList, activity, past] = await Promise.all([
    studentNames(user.id),
    view === "classes" ? [] : listActivity(user.id, view === "sync" ? "sync" : "changes", studentId),
    view === "classes" ? classList(user.id, { to: new Date(), studentId }) : [],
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
