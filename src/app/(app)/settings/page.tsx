import { CardContent, CardRoot } from "@heroui/react";
import { Initials, PageHeader, Section } from "@/components/bits";
import { ThemePicker } from "@/components/theme-picker";
import { Submit } from "@/components/ui";
import { logout } from "@/app/login/actions";
import { requireUser } from "@/lib/auth";
import { getI18n } from "@/lib/lang";
import { BR, ES, US } from "country-flag-icons/react/3x2";
import { setLang } from "../actions";

const languages = [["pt", "Português", BR], ["en", "English", US], ["es", "Español", ES]] as const;

const photos = [
  ["Edilson Rodrigues/Agência Senado", "CC BY 2.0", "https://commons.wikimedia.org/wiki/File:Virginia_Fonseca_na_CPI_das_BETS.jpg"],
  ["Andressa Anholete/Agência Senado", "CC BY 2.0", "https://commons.wikimedia.org/wiki/File:Virginia_Fonseca_na_CPI_das_BETS_02_(cropped).jpg"],
  ["Igor Jacinto/Vice Governadoria", "CC0", "https://commons.wikimedia.org/wiki/File:Ana_Castela_-_Verão_Maior_Paraná_2026_(cropped)_2.jpg"],
  ["Multishow", "CC BY 3.0", "https://commons.wikimedia.org/wiki/File:Ana_Castela_at_Lady_Night_in_2024_2.jpg"],
];

export default async function SettingsPage() {
  const user = await requireUser();
  const { t, lang } = await getI18n();

  return (
    <>
      <PageHeader title={t("settings")} />
      <CardRoot>
        <CardContent className="flex flex-row items-center justify-between gap-4 p-5">
          <div className="flex items-center gap-3">
            <Initials name={user.name} size={48} />
            <div>
              <p className="font-semibold">{user.name}</p>
              <p className="text-sm text-muted">{user.email}</p>
            </div>
          </div>
          <form action={logout}><Submit variant="danger-soft" size="sm">{t("logout")}</Submit></form>
        </CardContent>
      </CardRoot>

      <Section title={t("language")}>
        <div className="flex flex-wrap gap-2">
          {languages.map(([id, name, Flag]) => (
            <form key={id} action={setLang.bind(null, id)}>
              <Submit variant={id === lang ? "primary" : "secondary"} aria-pressed={id === lang}><Flag className="w-5 rounded-xs" /> {name}</Submit>
            </form>
          ))}
        </div>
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
