"use client";

import { Button, Label, ProgressBar } from "@heroui/react";
import { CalendarSync } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useState } from "react";
import { listSync, saveSync } from "@/app/(app)/actions";
import { MeetError, syncEvent } from "@/lib/google-meet";
import type { Key } from "@/lib/i18n";
import { useGoogle } from "./google-account";
import { useI18n } from "./i18n";

// Sends pending changes to Google Calendar: by itself while Google is authorized, else after a click.
// `pending` is a new array after every change in the app.
export function GoogleSync({ pending }: { pending: string[] }) {
  const { t } = useI18n();
  const { ready, scriptError, connected, connect } = useGoogle();
  const router = useRouter();
  const [progress, setProgress] = useState<{ done: number; total: number }>();
  const [synced, setSynced] = useState<string[]>();
  const [error, setError] = useState<Key>();
  const waiting = pending.length > 0 && pending !== synced;

  const run = async () => {
    setError(undefined);
    setProgress({ done: 0, total: pending.length });
    try {
      const accessToken = await connect();
      const ops = await listSync();
      const results: { eventId: string; wanted: string; ok: boolean }[] = [];
      let failure: unknown;
      for (const [i, { eventId, wanted, name, email, oldEmail, start, end, notify }] of ops.entries()) {
        try {
          await syncEvent(accessToken, eventId, wanted ? { title: t("classWith", { name }), start, end, emails: email ? [email] : [] } : null, oldEmail, notify);
          results.push({ eventId, wanted, ok: true });
        } catch (e) {
          failure = e;
          results.push({ eventId, wanted, ok: false });
          if (e instanceof MeetError && e.key === "meet_expired") break;
        }
        setProgress({ done: i + 1, total: ops.length });
        if (results.length === 10) await saveSync(results.splice(0));
      }
      if (results.length) await saveSync(results);
      router.refresh();
      if (failure) throw failure;
      setSynced(pending);
    } catch (e) {
      setError(e instanceof MeetError && e.key !== "meet_failed" ? e.key : "sync_failed");
    }
    setProgress(undefined);
  };

  const auto = useEffectEvent(run);
  const idle = connected && waiting && !progress && !error;
  useEffect(() => {
    if (!idle) return;
    const timer = setTimeout(auto);
    return () => clearTimeout(timer);
  }, [idle, pending]);
  const problem = scriptError ? "meet_script" : error;

  if (!waiting) return null;
  return (
    <div className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-4 z-10 flex flex-col items-end gap-2 md:bottom-6 md:left-auto md:max-w-sm">
      {progress ? (
        <ProgressBar value={progress.done} maxValue={progress.total} className="rounded-lg border bg-surface p-3 shadow-lg md:w-80">
          <Label>{t("syncing")}</Label>
          <ProgressBar.Output>{progress.done}/{progress.total}</ProgressBar.Output>
          <ProgressBar.Track><ProgressBar.Fill /></ProgressBar.Track>
        </ProgressBar>
      ) : (
        <>
          {problem && <p role="alert" className="rounded-lg border border-danger bg-surface p-3 text-sm text-danger">{t(problem)}</p>}
          {!problem && !connected && <p role="status" className="rounded-lg border bg-surface p-3 text-sm shadow-lg">{t("syncNotice", { n: pending.length })}</p>}
          <Button size="sm" className="shadow-lg" isDisabled={!ready} onPress={run}>
            <CalendarSync size={16} /> {t("syncGoogle", { n: pending.length })}
          </Button>
        </>
      )}
    </div>
  );
}
