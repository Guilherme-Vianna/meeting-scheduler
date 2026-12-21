"use client";

import { Button, CardContent, CardRoot } from "@heroui/react";
import Script from "next/script";
import { createContext, use, useState, useSyncExternalStore, type ReactNode } from "react";
import { saveGoogleAccount } from "@/app/(app)/actions";
import { authorize, hasToken, MeetError, signOut, watchToken } from "@/lib/google-meet";
import type { Key } from "@/lib/i18n";
import { useI18n } from "./i18n";

const Context = createContext<{ userId: number; email: string | null; ready: boolean; scriptError: boolean } | null>(null);

export function GoogleProvider({ userId, email, children }: { userId: number; email: string | null; children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [scriptError, setScriptError] = useState(false);
  return (
    <Context value={{ userId, email, ready, scriptError }}>
      <Script src="https://accounts.google.com/gsi/client" onReady={() => setReady(true)} onError={() => setScriptError(true)} />
      {children}
    </Context>
  );
}

export function useGoogle() {
  const { userId, email, ready, scriptError } = use(Context)!;
  return {
    email,
    ready,
    scriptError,
    connected: useSyncExternalStore(watchToken, () => hasToken(userId, email), () => false),
    // Must run directly in the click. Only `change` can replace the account in use.
    connect: async (change = false) => {
      const account = await authorize(userId, email, change);
      if (account.email !== email) await saveGoogleAccount(account.email);
      return account.accessToken;
    },
  };
}

export function GoogleAccount() {
  const { t } = useI18n();
  const { email, ready, scriptError, connected, connect } = useGoogle();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Key>();
  const open = async (change: boolean) => {
    setError(undefined);
    setPending(true);
    await connect(change).catch((e) => setError(e instanceof MeetError && e.key !== "meet_failed" ? e.key : "google_failed"));
    setPending(false);
  };
  const problem = scriptError ? "meet_script" : error;

  return (
    <CardRoot>
      <CardContent className="flex flex-col gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="font-semibold wrap-anywhere">{email ?? t("googleNone")}</p>
            {email && <p className={`text-sm ${connected ? "text-success" : "text-muted"}`}>{t(connected ? "googleConnected" : "googleDisconnected")}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            {!connected && <Button size="sm" isDisabled={!ready || pending} onPress={() => open(false)}>{t("googleSignIn")}</Button>}
            {email && <Button size="sm" variant="secondary" isDisabled={!ready || pending} onPress={() => open(true)}>{t("googleChange")}</Button>}
            {connected && <Button size="sm" variant="danger-soft" isDisabled={pending} onPress={signOut}>{t("logout")}</Button>}
          </div>
        </div>
        {email && <p className="text-xs text-muted">{t("googleChangeText")}</p>}
        {problem && <p role="alert" className="rounded-lg bg-danger/12 p-3 text-sm text-danger">{t(problem)}</p>}
      </CardContent>
    </CardRoot>
  );
}
