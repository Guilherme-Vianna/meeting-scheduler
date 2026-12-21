import { CalendarCheck } from "lucide-react";
import type { ReactNode } from "react";
import { Field } from "./ui";

const hues = [25, 60, 145, 200, 260, 320];

export function Initials({ name, size = 40 }: { name: string; size?: number }) {
  const hue = hues[[...name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % hues.length];
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full font-semibold"
      style={{ width: size, height: size, fontSize: size * 0.38, background: `light-dark(oklch(0.9 0.06 ${hue}), oklch(0.36 0.07 ${hue}))`, color: `light-dark(oklch(0.38 0.1 ${hue}), oklch(0.9 0.06 ${hue}))` }}
    >
      {name.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
    </span>
  );
}

export function Logo() {
  return (
    <p className="flex items-center gap-2.5 font-display text-xl font-bold tracking-tight">
      <span className="grid size-9 place-items-center rounded-xl bg-linear-to-br from-accent to-accent-deep text-accent-foreground"><CalendarCheck size={20} /></span>
      Class Planner
    </p>
  );
}

export function PageHeader({ title, subtitle, children }: { title: ReactNode; subtitle?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight md:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
      </div>
      {children}
    </header>
  );
}

export function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="mt-10">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-lg font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function StudentFields({ s }: { s?: { id: number; name: string } }) {
  return (
    <>
      {s && <input type="hidden" name="id" value={s.id} />}
      <Field label="Name" name="name" defaultValue={s?.name} required />
    </>
  );
}
