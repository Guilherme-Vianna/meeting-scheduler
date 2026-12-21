import { CardContent, CardRoot, Chip } from "@heroui/react";
import { eq, gte, or } from "drizzle-orm";
import Link from "next/link";
import { Initials, PageHeader, StudentFields } from "@/components/bits";
import { FormModal } from "@/components/ui";
import { saveStudent } from "../actions";
import { requireUser } from "@/lib/auth";
import { classList, counts, fillSchedules, monthOf } from "@/lib/classes";
import { classes, db, plans, students } from "@/lib/db";
import { DAYS, fromLocal, today } from "@/lib/time";

export default async function StudentsPage() {
  const user = await requireUser();
  await fillSchedules(user.id);
  const [list, upcoming] = await Promise.all([
    db.select({ s: students, plan: plans }).from(students).leftJoin(plans, eq(plans.id, students.planId)).where(eq(students.userId, user.id)).orderBy(students.name),
    classList(user.id, or(gte(classes.startsAt, fromLocal(`${today().slice(0, 7)}-01T00:00`)), eq(classes.status, "missed"))),
  ]);
  const month = monthOf(new Date());

  return (
    <>
      <PageHeader title="Students" subtitle={`${list.length} students`}>
        <FormModal title="New student" trigger="Add student" action={saveStudent}>
          <StudentFields />
        </FormModal>
      </PageHeader>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map(({ s, plan }) => {
          const mine = upcoming.filter((c) => c.studentId === s.id);
          const used = mine.filter((c) => counts(c.status) && monthOf(c.startsAt) === month).length;
          const next = mine.find((c) => c.status === "scheduled" && !c.past);
          return (
            <Link key={s.id} href={`/students/${s.id}`} className="group">
              <CardRoot className="h-full transition group-hover:-translate-y-0.5 group-hover:shadow-md">
                <CardContent className="flex flex-col gap-4 p-5">
                  <div className="flex items-center gap-3">
                    <Initials name={s.name} />
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{s.name}</p>
                      <p className="truncate text-sm text-muted">{s.slots.map((x) => `${DAYS[x.day]} ${x.time}`).join(" · ") || "No weekly schedule"}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    {plan ? <Chip size="sm" variant="soft" color={used >= plan.lessons ? "success" : "accent"}>{used}/{plan.lessons} this month</Chip> : <Chip size="sm" variant="soft">No plan</Chip>}
                    <span className="whitespace-nowrap text-muted">{next ? `Next: ${next.day}` : ""}</span>
                  </div>
                </CardContent>
              </CardRoot>
            </Link>
          );
        })}
      </div>
    </>
  );
}
