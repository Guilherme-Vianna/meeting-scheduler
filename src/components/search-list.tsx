"use client";

import { Button, SearchField } from "@heroui/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Fragment, useState, type ReactNode } from "react";
import { useI18n } from "./i18n";

const PAGE = 50;
const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

// Filters as you type, ignoring accents and word order. The search covers every page. Items with a group get a heading per group.
export function SearchList({ items, label, empty, className }: { items: { id: number; text: string; group?: string; node: ReactNode }[]; label: string; empty?: string; className: string }) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  // The page belongs to one search and one filter: changing either goes back to the first
  const filter = `${useSearchParams()} ${query}`;
  const [saved, setSaved] = useState({ filter, page: 0 });
  const words = fold(query).split(/\s+/);
  const found = items.filter((i) => { const text = fold(i.text); return words.every((w) => text.includes(w)); });
  const pages = Math.ceil(found.length / PAGE);
  const page = saved.filter === filter ? Math.max(0, Math.min(saved.page, pages - 1)) : 0;
  const go = (to: number) => { setSaved({ filter, page: to }); scrollTo({ top: 0 }); };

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
        {Object.entries(Object.groupBy(found.slice(page * PAGE, (page + 1) * PAGE), (i) => i.group ?? "")).map(([group, list]) => (
          <div key={group}>
            {group && <h2 className="mb-2 text-sm font-semibold">{group}</h2>}
            <div className={className}>{list!.map((i) => <Fragment key={i.id}>{i.node}</Fragment>)}</div>
          </div>
        ))}
      </div>
      {pages > 1 && (
        <nav className="mt-6 flex items-center justify-center gap-3">
          <Button size="sm" variant="tertiary" isIconOnly aria-label={t("previousPeriod")} isDisabled={page === 0} onPress={() => go(page - 1)}><ChevronLeft size={18} /></Button>
          <span role="status" className="text-sm text-muted tabular-nums">{t("pageOf", { page: page + 1, pages })}</span>
          <Button size="sm" variant="tertiary" isIconOnly aria-label={t("nextPeriod")} isDisabled={page === pages - 1} onPress={() => go(page + 1)}><ChevronRight size={18} /></Button>
        </nav>
      )}
    </>
  );
}
