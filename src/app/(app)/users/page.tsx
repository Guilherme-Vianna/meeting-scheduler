import { CardContent, CardRoot } from "@heroui/react";
import { register } from "@/actions/auth";
import { Initials, PageHeader } from "@/components/bits";
import { SearchList } from "@/components/search-list";
import { Field, Submit } from "@/components/ui";
import { getI18n } from "@/lib/lang";
import { listUsers, requireUser } from "@/server/services/auth";

export default async function UsersPage({ searchParams }: PageProps<"/users">) {
  await requireUser();
  const { t } = await getI18n();
  const [{ created, exists }, list] = await Promise.all([
    searchParams,
    listUsers(),
  ]);

  return (
    <>
      <PageHeader title={t("registerUser")} subtitle={t("registerIntro")} />
      <div className="grid items-start gap-6 md:grid-cols-2">
        <CardRoot>
          <CardContent className="p-6">
            <form action={register} className="flex flex-col gap-4">
              <Field label={t("name")} name="name" required />
              <Field label={t("email")} name="email" type="email" required />
              <Field label={t("password")} name="password" type="password" required />
              <Submit className="mt-2 self-start">{t("register")}</Submit>
            </form>
            {created && <p className="mt-3 text-sm text-success">{t("userCreated", { email: String(created) })}</p>}
            {exists && <p className="mt-3 text-sm text-danger">{t("userExists", { email: String(exists) })}</p>}
          </CardContent>
        </CardRoot>
        <div>
          <SearchList
            label={t("searchUsers")}
            className="card gap-0 bg-surface p-2"
            items={list.map((u) => ({
              id: u.id,
              text: `${u.name} ${u.email}`,
              node: (
                <div className="flex items-center gap-3 px-3 py-2">
                  <Initials name={u.name} size={36} />
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{u.name}</p>
                    <p className="truncate text-sm text-muted">{u.email}</p>
                  </div>
                </div>
              ),
            }))}
          />
        </div>
      </div>
    </>
  );
}
