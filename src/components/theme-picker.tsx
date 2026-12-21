"use client";

const themes = ["tangerine", "rose", "grape", "ocean", "teal", "forest", "cocoa", "graphite"];

export function ThemePicker() {
  return (
    <div role="radiogroup" aria-label="Color theme" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {themes.map((id) => (
        <label key={id} data-color={id} className="cursor-pointer rounded-xl border-2 border-border bg-background p-2 transition-colors hover:border-muted has-checked:border-accent has-focus-visible:ring-2 has-focus-visible:ring-accent has-focus-visible:ring-offset-2 has-focus-visible:ring-offset-surface">
          <input
            type="radio"
            name="theme"
            className="sr-only"
            ref={(el) => { if (el && document.documentElement.dataset.color === id) el.checked = true; }}
            onChange={() => { document.documentElement.dataset.color = localStorage.theme = id; }}
          />
          <span className="flex h-14 gap-2 rounded-lg bg-surface p-2">
            <span className="w-1/3 rounded-md bg-linear-to-br from-accent to-accent-deep" />
            <span className="flex flex-1 flex-col justify-center gap-1.5">
              <span className="h-1.5 rounded-full bg-muted" />
              <span className="h-1.5 w-2/3 rounded-full bg-border" />
            </span>
          </span>
          <span className="block pt-2 pb-0.5 text-center text-sm font-medium capitalize">{id}</span>
        </label>
      ))}
    </div>
  );
}
