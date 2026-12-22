import { CardRoot } from "@heroui/react";
import type { ClassView } from "@/server/services/class-list";
import { getI18n } from "@/lib/lang";
import { dayName, today, weekday } from "@/lib/time";
import { ClassRow } from "./class-item";

export async function DayList({ list }: { list: ClassView[] }) {
  const { t, lang } = await getI18n();
  return (
    <CardRoot className="gap-0 divide-y divide-separator">
      {list.length === 0 && <p className="p-5 text-muted">{t("noClasses")}</p>}
      {Object.entries(Object.groupBy(list, (c) => c.local.slice(0, 10))).map(([date, items]) => (
        <div key={date} className="flex gap-1 p-3 sm:gap-3">
          <div className={`grid h-14 w-12 shrink-0 place-content-center rounded-xl text-center ${date === today() ? "bg-accent text-accent-foreground" : "bg-default"}`}>
            <span className="text-xs">{dayName(weekday(date), lang)}</span>
            <span className="font-display text-xl leading-6 font-bold">{Number(date.slice(8))}</span>
          </div>
          <div className="min-w-0 flex-1">
            {items!.map((c) => <ClassRow key={c.id} c={c} />)}
          </div>
        </div>
      ))}
    </CardRoot>
  );
}
