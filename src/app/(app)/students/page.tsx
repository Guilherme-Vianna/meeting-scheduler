import { CardContent, CardRoot } from "@heroui/react";
import { buttonVariants } from "@heroui/styles";
import { eq, gte } from "drizzle-orm";
import Link from "next/link";
import { Initials, PageHeader } from "@/components/bits";
import { SearchList } from "@/components/search-list";
import { StudentFields } from "@/components/student-fields";
import { FormModal } from "@/components/ui";
import { saveStudent } from "../actions";
import { requireUser } from "@/lib/auth";
import { classList, counts, fillSchedules, monthOf } from "@/lib/classes";
import { classes, db, students } from "@/lib/db";
import { getI18n } from "@/lib/lang";
import { dayName, fromLocal, today } from "@/lib/time";

export default async function StudentsPage({ searchParams }: PageProps<"/students">) {
  const user = await requireUser();
  const { t, lang } = await getI18n();
  const active = !(await searchParams).inactive;
  await fillSchedules(user.id);
  const [all, upcoming] = await Promise.all([
    db.select().from(students).where(eq(students.userId, user.id)).orderBy(students.name),
    classList(user.id, gte(classes.startsAt, fromLocal(`${today().slice(0, 7)}-01T00:00`))),
  ]);
  const list = all.filter((s) => s.active === active);
  const others = all.length - list.length;
  const month = monthOf(new Date());

  return (
    <>
      <PageHeader title={t(active ? "students" : "inactiveStudents")} subtitle={t("studentCount", { n: list.length })}>
        <div className="flex flex-wrap gap-2">
          {(others > 0 || !active) && <Link href={active ? "/students?inactive=1" : "/students"} className={buttonVariants({ variant: "tertiary" })}>{t(active ? "seeInactive" : "seeActive", { n: others })}</Link>}
          <FormModal title={t("newStudent")} trigger={t("addStudent")} action={saveStudent}>
            <StudentFields />
          </FormModal>
        </div>
      </PageHeader>
      <SearchList
        label={t("searchStudents")}
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
        items={list.map((s) => {
          const mine = upcoming.filter((c) => c.studentId === s.id);
          const used = mine.filter((c) => counts(c.status) && monthOf(c.startsAt) === month).length;
          const next = mine.find((c) => c.status === "scheduled" && !c.past);
          return { id: s.id, text: [s.name, s.email, s.phone, s.phone.replace(/\D/g, "")].join(" "), node: (
            <Link href={`/students/${s.id}`} className="group">
              <CardRoot className="h-full transition group-hover:-translate-y-0.5 group-hover:shadow-md">
                <CardContent className="flex flex-col gap-4 p-5">
                  <div className="flex items-center gap-3">
                    <Initials name={s.name} size={44} />
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{s.name}</p>
                      <p className="truncate text-sm text-muted">{s.slots.map((x) => `${dayName(x.day, lang)} ${x.time}`).join(" · ") || t("noWeekly")}</p>
                    </div>
                  </div>
                  <p className="mt-auto flex justify-between gap-2 text-sm">
                    <span className="font-medium">{t("monthClasses", { n: used })}</span>
                    <span className="text-muted">{next ? t("next", { when: next.day }) : t("noneAhead")}</span>
                  </p>
                </CardContent>
              </CardRoot>
            </Link>
          ) };
        })}
      />
    </>
  );
}
