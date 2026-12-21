import { CardContent, CardRoot } from "@heroui/react";
import { and, eq, ne } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Initials, PageHeader, Section } from "@/components/bits";
import { GoogleAccount } from "@/components/google-account";
import { ThemePicker } from "@/components/theme-picker";
import { Field, Submit } from "@/components/ui";
import { logout } from "@/app/login/actions";
import { requireUser } from "@/lib/auth";
import { db, sessions, users } from "@/lib/db";
import { getI18n } from "@/lib/lang";
import { hashPassword, verifyPassword } from "@/lib/password";
import { BR, ES, US } from "country-flag-icons/react/3x2";
import { setLang } from "../actions";

const languages = [["pt", "Português", BR], ["en", "English", US], ["es", "Español", ES]] as const;

const photos = [
  ["Edilson Rodrigues/Agência Senado", "CC BY 2.0", "https://commons.wikimedia.org/wiki/File:Virginia_Fonseca_na_CPI_das_BETS.jpg"],
  ["Andressa Anholete/Agência Senado", "CC BY 2.0", "https://commons.wikimedia.org/wiki/File:Virginia_Fonseca_na_CPI_das_BETS_02_(cropped).jpg"],
  ["Igor Jacinto/Vice Governadoria", "CC0", "https://commons.wikimedia.org/wiki/File:Ana_Castela_-_Verão_Maior_Paraná_2026_(cropped)_2.jpg"],
  ["Multishow", "CC BY 3.0", "https://commons.wikimedia.org/wiki/File:Ana_Castela_at_Lady_Night_in_2024_2.jpg"],
];

async function changePassword(form: FormData) {
  "use server";
  const { id } = await requireUser();
  const password = String(form.get("new"));
  if (password !== form.get("repeat")) redirect("/settings?password=mismatch");
  const [user] = await db.select().from(users).where(eq(users.id, id));
  if (!verifyPassword(String(form.get("current")), user.passwordHash)) redirect("/settings?password=wrong");
  await db.update(users).set({ passwordHash: hashPassword(password) }).where(eq(users.id, id));
  // Logs out every other device
  await db.delete(sessions).where(and(eq(sessions.userId, id), ne(sessions.token, (await cookies()).get("session")!.value)));
  redirect("/settings?password=changed");
}

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const user = await requireUser();
  const { t, lang } = await getI18n();
  const { password } = await searchParams;

  return (
    <>
      <PageHeader title={t("settings")} />
      <CardRoot>
        <CardContent className="flex flex-row items-center justify-between gap-4 p-5">
          <div className="flex min-w-0 items-center gap-3">
            <Initials name={user.name} size={48} />
            <div className="min-w-0">
              <p className="truncate font-semibold">{user.name}</p>
              <p className="truncate text-sm text-muted">{user.email}</p>
            </div>
          </div>
          <form action={logout}><Submit variant="danger-soft" size="sm">{t("logout")}</Submit></form>
        </CardContent>
      </CardRoot>

      <Section title={t("language")}>
        <div className="flex flex-wrap gap-2">
          {languages.map(([id, name, Flag]) => (
            <form key={id} action={setLang.bind(null, id)}>
              <Submit variant={id === lang ? "primary" : "secondary"} aria-pressed={id === lang} className="max-sm:px-2.5"><Flag className="w-5 rounded-xs" /> {name}</Submit>
            </form>
          ))}
        </div>
      </Section>

      {process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID && <Section title={t("googleAccount")}><GoogleAccount /></Section>}

      <Section title={t("changePassword")}>
        <CardRoot>
          <CardContent className="p-5">
            <form action={changePassword} className="grid items-end gap-4 sm:grid-cols-3">
              <Field label={t("currentPassword")} name="current" type="password" required />
              <Field label={t("newPassword")} name="new" type="password" required />
              <Field label={t("repeatPassword")} name="repeat" type="password" required />
              <Submit className="justify-self-start">{t("changePassword")}</Submit>
            </form>
            {password && <p role="status" className={`mt-3 text-sm ${password === "changed" ? "text-success" : "text-danger"}`}>{t(password === "changed" ? "passwordChanged" : password === "wrong" ? "passwordWrong" : "passwordMismatch")}</p>}
          </CardContent>
        </CardRoot>
      </Section>

      <Section title={t("colorTheme")}>
        <CardRoot><CardContent className="p-5"><ThemePicker /></CardContent></CardRoot>
        <p className="mt-3 text-xs text-muted">
          {t("photoCredits")}: {photos.map(([author, license, url], i) => <span key={url}>{i > 0 && ", "}<a href={url} className="underline">{author} ({license})</a></span>)}
        </p>
      </Section>
    </>
  );
}
