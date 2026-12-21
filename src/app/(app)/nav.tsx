"use client";

import { CalendarDays, History, House, Settings, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  ["/", "Today", House],
  ["/calendar", "Calendar", CalendarDays],
  ["/students", "Students", Users],
  ["/history", "History", History],
  ["/settings", "Settings", Settings],
] as const;

export function Nav() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 flex justify-around border-t border-border bg-surface/90 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur md:sticky md:top-0 md:h-dvh md:w-60 md:flex-col md:justify-start md:gap-1 md:border-t-0 md:border-r md:bg-transparent md:p-4">
      <p className="hidden px-3 pt-2 pb-6 text-lg font-bold tracking-tight md:block">
        Class<span className="text-accent">Planner</span>
      </p>
      {links.map(([href, label, Icon]) => {
        const active = href === "/" ? path === "/" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`flex flex-col items-center gap-1 rounded-xl px-3 py-2 text-[11px] font-medium transition-colors md:flex-row md:gap-3 md:text-sm ${active ? "text-accent md:bg-accent/10" : "text-muted hover:text-foreground md:hover:bg-default"}`}
          >
            <Icon size={20} strokeWidth={active ? 2.4 : 1.8} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
