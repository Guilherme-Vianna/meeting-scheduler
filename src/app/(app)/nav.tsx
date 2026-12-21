"use client";

import { CalendarDays, History, House, Settings, UserPlus, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/bits";
import { useI18n } from "@/components/i18n";

const links = [
  ["/", "today", House],
  ["/calendar", "calendar", CalendarDays],
  ["/students", "students", Users],
  ["/history", "history", History],
  ["/users", "users", UserPlus],
  ["/settings", "settings", Settings],
] as const;

export function Nav() {
  const path = usePathname();
  const { t } = useI18n();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t border-border bg-surface/90 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur md:sticky md:top-0 md:h-dvh md:w-60 md:shrink-0 md:flex-col md:justify-start md:gap-1 md:border-t-0 md:border-r md:bg-surface md:p-4">
      <div className="hidden px-2 pt-2 pb-6 md:block"><Logo /></div>
      {links.map(([href, label, Icon]) => {
        const active = href === "/" ? path === "/" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[11px] font-medium transition-colors md:flex-none md:flex-row md:gap-3 md:px-3 md:text-sm ${active ? "text-accent-soft-foreground md:bg-accent-soft" : "text-muted hover:text-foreground md:hover:bg-default"}`}
          >
            <span className={`rounded-full px-3 py-1 transition-colors md:p-0 ${active ? "bg-accent-soft md:bg-transparent" : ""}`}>
              <Icon size={20} strokeWidth={active ? 2.4 : 1.8} />
            </span>
            {t(label)}
          </Link>
        );
      })}
    </nav>
  );
}
