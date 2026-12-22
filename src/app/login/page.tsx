import { CardContent, CardRoot } from "@heroui/react";
import { Logo } from "@/components/bits";
import { Field, Submit } from "@/components/ui";
import { getI18n } from "@/lib/lang";
import { login } from "@/actions/auth";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;
  const { t } = await getI18n();
  return (
    <main className="grid min-h-dvh place-items-center bg-[radial-gradient(ellipse_at_top,var(--accent-soft),transparent_60%)] p-4">
      <CardRoot className="w-full max-w-sm">
        <CardContent className="p-8">
          <Logo />
          <p className="mt-3 mb-6 text-muted">{t("loginIntro")}</p>
          <form action={login} className="flex flex-col gap-4">
            <Field label={t("email")} name="email" type="email" required />
            <Field label={t("password")} name="password" type="password" required />
            {error && <p className="text-sm text-danger">{t(error === "locked" ? "loginLocked" : "loginInvalid")}</p>}
            <Submit className="mt-2">{t("login")}</Submit>
          </form>
        </CardContent>
      </CardRoot>
    </main>
  );
}
