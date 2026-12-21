"use client";

import { Button } from "@heroui/react";
import { CalendarSync } from "lucide-react";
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
  const [left, setLeft] = useState(0);
  const [synced, setSynced] = useState<string[]>();
  const [error, setError] = useState<Key>();
  const waiting = pending.length > 0 && pending !== synced;

  const run = async () => {
    setError(undefined);
    setLeft(pending.length);
    try {
      const accessToken = await connect();
      const ops = await listSync();
      const done: { eventId: string; wanted: string }[] = [];
      let failure: unknown;
      for (const [i, { eventId, wanted, name, email, oldEmail, start, end, notify }] of ops.entries()) {
        setLeft(ops.length - i);
        try {
          await syncEvent(accessToken, eventId, wanted ? { title: t("classWith", { name }), start, end, emails: email ? [email] : [] } : null, oldEmail, notify);
          done.push({ eventId, wanted });
        } catch (e) {
          failure = e;
          if (e instanceof MeetError && e.key === "meet_expired") break;
        }
        if (done.length === 10) await saveSync(done.splice(0));
      }
      if (done.length) await saveSync(done);
      if (failure) throw failure;
      setSynced(pending);
    } catch (e) {
      setError(e instanceof MeetError && e.key !== "meet_failed" ? e.key : "sync_failed");
    }
    setLeft(0);
  };

  const auto = useEffectEvent(run);
  const idle = connected && waiting && !left && !error;
  useEffect(() => {
    if (!idle) return;
    const timer = setTimeout(auto);
    return () => clearTimeout(timer);
  }, [idle, pending]);
  const problem = scriptError ? "meet_script" : error;

  if (!waiting) return null;
  return (
    <div className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-4 z-10 flex flex-col items-end gap-2 md:bottom-6 md:left-auto md:max-w-sm">
      {problem && <p role="alert" className="rounded-lg border border-danger bg-surface p-3 text-sm text-danger">{t(problem)}</p>}
      <Button size="sm" className="shadow-lg" isDisabled={!ready} isPending={left > 0} onPress={run}>
        <CalendarSync size={16} /> {left ? t("syncing", { n: left }) : t("syncGoogle", { n: pending.length })}
      </Button>
    </div>
  );
}
