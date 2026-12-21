import { CardContent, CardRoot } from "@heroui/react";
import { and, desc, eq, lt } from "drizzle-orm";
import Link from "next/link";
import { Initials, PageHeader } from "@/components/bits";
import { StatusChip } from "@/components/class-item";
import { requireUser } from "@/lib/auth";
import { classList } from "@/lib/classes";
import { classes, db, logs, students } from "@/lib/db";
import { dayLabel, time } from "@/lib/time";

export default async function HistoryPage({ searchParams }: PageProps<"/history">) {
  const user = await requireUser();
  const { view, student } = await searchParams;
  const studentId = Number(student) || undefined;
  const [studentList, activity, past] = await Promise.all([
    db.select({ id: students.id, name: students.name }).from(students).where(eq(students.userId, user.id)).orderBy(students.name),
    view === "classes"
      ? []
      : db.select({ log: logs, student: students.name }).from(logs).innerJoin(students, eq(students.id, logs.studentId))
          .where(and(eq(students.userId, user.id), studentId ? eq(logs.studentId, studentId) : undefined)).orderBy(desc(logs.at)).limit(300),
    view === "classes" ? classList(user.id, and(lt(classes.startsAt, new Date()), studentId ? eq(classes.studentId, studentId) : undefined)) : [],
  ]);
  const days = Object.entries(Object.groupBy(activity, (a) => dayLabel(a.log.at)));
  const link = (v?: string, s?: number) => `/history?${new URLSearchParams({ ...(v && { view: v }), ...(s && { student: String(s) }) })}`;
  const pill = (active: boolean) => `rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${active ? "bg-foreground text-background" : "bg-default text-muted hover:text-foreground"}`;

  return (
    <>
      <PageHeader title="History" subtitle="Every change and every class, as it happened" />
      <div className="mb-3 flex gap-2">
        <Link href={link(undefined, studentId)} className={pill(view !== "classes")}>Changes</Link>
        <Link href={link("classes", studentId)} className={pill(view === "classes")}>Past classes</Link>
      </div>
      <div className="mb-6 flex gap-2 overflow-x-auto pb-1">
        <Link href={link(view as string)} className={pill(!studentId)}>All students</Link>
        {studentList.map((s) => <Link key={s.id} href={link(view as string, s.id)} className={`shrink-0 ${pill(studentId === s.id)}`}>{s.name}</Link>)}
      </div>

      {view === "classes" ? (
        <CardRoot>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead className="text-left text-muted">
                <tr className="border-b border-border"><th className="p-3 font-medium">Date</th><th className="p-3 font-medium">Student</th><th className="p-3 font-medium">Subject</th><th className="p-3 font-medium">Status</th></tr>
              </thead>
              <tbody>
                {past.reverse().map((c) => (
                  <tr key={c.id} className="border-b border-separator last:border-0">
                    <td className="p-3 whitespace-nowrap">{c.day} · {c.time}{c.movedFrom && <span className="block text-xs text-muted">moved from {c.movedFrom}</span>}</td>
                    <td className="p-3 font-medium whitespace-nowrap">{c.student}</td>
                    <td className="p-3 text-muted">{c.subject || "—"}{c.makeupOf && " (make-up)"}</td>
                    <td className="p-3"><StatusChip status={c.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {past.length === 0 && <p className="p-4 text-muted">No past classes yet.</p>}
          </CardContent>
        </CardRoot>
      ) : (
        <div className="flex flex-col gap-6">
          {days.length === 0 && <p className="text-muted">Nothing recorded yet.</p>}
          {days.map(([day, items]) => (
            <div key={day}>
              <p className="mb-2 text-sm font-semibold">{day}</p>
              <CardRoot>
                <CardContent className="p-2">
                  {items!.map(({ log, student }) => (
                    <div key={log.id} className="flex items-center gap-3 rounded-lg px-3 py-2">
                      <Initials name={student} size={32} />
                      <p className="min-w-0 flex-1 text-sm"><b>{student}</b> · {log.text}</p>
                      <span className="text-xs text-muted tabular-nums">{time(log.at)}</span>
                    </div>
                  ))}
                </CardContent>
              </CardRoot>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
