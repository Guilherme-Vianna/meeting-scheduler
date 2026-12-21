import { CardContent, CardRoot } from "@heroui/react";
import { redirect } from "next/navigation";
import { Initials, PageHeader } from "@/components/bits";
import { SearchList } from "@/components/search-list";
import { Field, Submit } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { db, users } from "@/lib/db";
import { getI18n } from "@/lib/lang";
import { hashPassword } from "@/lib/password";

async function register(form: FormData) {
  "use server";
  await requireUser();
  const email = String(form.get("email")).trim().toLowerCase();
  const [user] = await db
    .insert(users)
    .values({ name: String(form.get("name")).trim(), email, passwordHash: hashPassword(String(form.get("password"))) })
    .onConflictDoNothing()
    .returning();
  redirect(`/users?${user ? "created" : "exists"}=${encodeURIComponent(email)}`);
}

export default async function UsersPage({ searchParams }: PageProps<"/users">) {
  await requireUser();
  const { t } = await getI18n();
  const [{ created, exists }, list] = await Promise.all([
    searchParams,
    db.select({ id: users.id, name: users.name, email: users.email }).from(users).orderBy(users.name),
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
