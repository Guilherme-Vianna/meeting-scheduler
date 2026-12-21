import { CardRoot } from "@heroui/react";
import { buttonVariants } from "@heroui/styles";
import { and, eq } from "drizzle-orm";
import { Video } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Logo, PageHeader, Section } from "@/components/bits";
import { classList, fillSchedules } from "@/lib/classes";
import { classes, db, students } from "@/lib/db";
import { getI18n } from "@/lib/lang";
import { monthLabel } from "@/lib/time";

export const metadata: Metadata = { robots: { index: false }, referrer: "no-referrer" };

// Public and read-only: whoever has the link sees only this student's upcoming classes.
export default async function StudentCalendar({ params }: PageProps<"/c/[token]">) {
  const { token } = await params;
  const { t, lang } = await getI18n();
  const [s] = await db.select().from(students).where(and(eq(students.shareToken, token), eq(students.active, true)));
  if (!s) notFound();
  await fillSchedules(s.userId);
  const list = (await classList(s.userId, and(eq(classes.studentId, s.id), eq(classes.status, "scheduled")))).filter((c) => !c.past);

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6 md:py-10">
      <div className="mb-8"><Logo /></div>
      <PageHeader title={t("studentCalendar", { name: s.name.split(" ")[0] })} subtitle={t("classCount", { n: list.length })} />
      {list.length === 0 && <p className="text-muted">{t("noClasses")}</p>}
      {Object.entries(Object.groupBy(list, (c) => c.local.slice(0, 7))).map(([month, items]) => (
        <Section key={month} title={monthLabel(items![0].startsAt, lang)}>
          <CardRoot className="gap-0 divide-y divide-separator p-0">
            {items!.map((c) => (
              <div key={c.id} className="flex min-h-16 items-center justify-between gap-3 px-4 py-3">
                <p><span className="block font-semibold">{c.day}</span><span className="text-sm text-muted tabular-nums">{c.time}</span></p>
                {c.meetLink && <a href={c.meetLink} target="_blank" rel="noreferrer" className={buttonVariants({ size: "sm" })}><Video size={16} /> {t("joinClass")}</a>}
              </div>
            ))}
          </CardRoot>
        </Section>
      ))}
    </main>
  );
}
