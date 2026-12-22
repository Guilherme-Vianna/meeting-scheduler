import { CardContent, CardRoot } from "@heroui/react";
import { connectGoogle, disconnectGoogle } from "@/actions/google";
import { getI18n } from "@/lib/lang";
import type { Key } from "@/lib/i18n";
import { Submit } from "./ui";

export async function GoogleAccount({ email, connected, error }: { email: string | null; connected: boolean; error?: Key }) {
  const { t } = await getI18n();
  return (
    <CardRoot>
      <CardContent className="flex flex-col gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="font-semibold wrap-anywhere">{email ?? t("googleNone")}</p>
            {email && <p className={`text-sm ${connected ? "text-success" : "text-muted"}`}>{t(connected ? "googleConnected" : "googleDisconnected")}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            {!connected && <form action={connectGoogle.bind(null, false)}><Submit size="sm">{t("googleSignIn")}</Submit></form>}
            {email && <form action={connectGoogle.bind(null, true)}><Submit size="sm" variant="secondary">{t("googleChange")}</Submit></form>}
            {connected && <form action={disconnectGoogle}><Submit size="sm" variant="danger-soft">{t("logout")}</Submit></form>}
          </div>
        </div>
        {email && <p className="text-xs text-muted">{t("googleChangeText")}</p>}
        {error && <p role="alert" className="rounded-lg bg-danger/12 p-3 text-sm text-danger">{t(error)}</p>}
      </CardContent>
    </CardRoot>
  );
}
