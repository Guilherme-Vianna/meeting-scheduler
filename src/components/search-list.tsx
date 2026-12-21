"use client";

import { SearchField } from "@heroui/react";
import { Fragment, useState, type ReactNode } from "react";
import { useI18n } from "./i18n";

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

// Filters as you type, ignoring accents and word order. Items with a group get a heading per group.
export function SearchList({ items, label, empty, className }: { items: { id: number; text: string; group?: string; node: ReactNode }[]; label: string; empty?: string; className: string }) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const words = fold(query).split(/\s+/);
  const found = items.filter((i) => { const text = fold(i.text); return words.every((w) => text.includes(w)); });

  return (
    <>
      <SearchField aria-label={label} value={query} onChange={setQuery} className="mb-6 w-full">
        <SearchField.Group>
          <SearchField.SearchIcon />
          <SearchField.Input placeholder={label} />
          <SearchField.ClearButton />
        </SearchField.Group>
      </SearchField>
      {found.length === 0 && <p role="status" className="text-muted">{query ? t("nothingFound", { q: query }) : empty}</p>}
      <div className="flex flex-col gap-6">
        {Object.entries(Object.groupBy(found, (i) => i.group ?? "")).map(([group, list]) => (
          <div key={group}>
            {group && <h2 className="mb-2 text-sm font-semibold">{group}</h2>}
            <div className={className}>{list!.map((i) => <Fragment key={i.id}>{i.node}</Fragment>)}</div>
          </div>
        ))}
      </div>
    </>
  );
}
