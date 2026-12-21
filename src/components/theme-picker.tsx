"use client";

import type { Key } from "@/lib/i18n";
import { classicThemes, funThemes } from "@/lib/themes";
import { useI18n } from "./i18n";

function Themes({ title, themes }: { title: Key; themes: (keyof typeof funThemes | (typeof classicThemes)[number])[] }) {
  const { t } = useI18n();
  return (
    <fieldset>
      <legend className="mb-3 text-sm text-muted">{t(title)}</legend>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {themes.map((id) => {
          const fun = id in funThemes ? funThemes[id as keyof typeof funThemes] : undefined;
          return (
            <label key={id} data-color={id} className="cursor-pointer rounded-xl border-2 border-border bg-background p-2 text-foreground transition hover:border-muted has-checked:border-accent has-focus-visible:ring-2 has-focus-visible:ring-accent has-focus-visible:ring-offset-2 has-focus-visible:ring-offset-surface">
              <input
                type="radio"
                name="theme"
                className="sr-only"
                ref={(el) => { if (el && document.documentElement.dataset.color === id) el.checked = true; }}
                onChange={() => {
                  const root = document.documentElement;
                  root.dataset.color = localStorage.theme = id;
                  root.classList.toggle("dark", fun?.dark ?? matchMedia("(prefers-color-scheme: dark)").matches);
                }}
              />
              <span className="flex h-14 gap-2 rounded-lg bg-surface p-2">
                <span className="grid w-1/3 place-items-center rounded-md bg-linear-to-br from-accent to-accent-deep text-xl">{fun?.emoji}</span>
                <span className="flex flex-1 flex-col justify-center gap-1.5">
                  <span className="h-1.5 rounded-full bg-muted" />
                  <span className="h-1.5 w-2/3 rounded-full bg-border" />
                </span>
              </span>
              <span className="block pt-2 pb-0.5 text-center font-display text-sm font-medium">{t(`theme_${id}`)}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function ThemePicker() {
  return (
    <div className="flex flex-col gap-6">
      <Themes title="themeFun" themes={Object.keys(funThemes) as (keyof typeof funThemes)[]} />
      <Themes title="themeClassic" themes={[...classicThemes]} />
    </div>
  );
}
