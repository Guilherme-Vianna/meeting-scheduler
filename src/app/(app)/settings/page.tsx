import { CardContent, CardRoot, Chip } from "@heroui/react";
import { buttonVariants } from "@heroui/styles";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { Initials, PageHeader, Section } from "@/components/bits";
import { Field, FormModal, Submit } from "@/components/ui";
import { savePlan } from "../actions";
import { logout } from "@/app/login/actions";
import { requireUser } from "@/lib/auth";
import { db, plans, users } from "@/lib/db";
import { googleReady } from "@/lib/google";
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
  redirect(`/settings?${user ? "created" : "exists"}=${encodeURIComponent(email)}`);
}

function PlanFields({ p }: { p?: { id: number; name: string; lessons: number } }) {
  return (
    <>
      {p && <input type="hidden" name="id" value={p.id} />}
      <Field label="Name" name="name" defaultValue={p?.name} placeholder="Monthly 4" required />
      <Field label="Lessons per month" name="lessons" type="number" defaultValue={p && String(p.lessons)} required />
    </>
  );
}

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const user = await requireUser();
  const { created, exists } = await searchParams;
  const planList = await db.select().from(plans).where(eq(plans.userId, user.id)).orderBy(plans.lessons);

  return (
    <>
      <PageHeader title="Settings" />
      <CardRoot>
        <CardContent className="flex flex-row items-center justify-between gap-4 p-5">
          <div className="flex items-center gap-3">
            <Initials name={user.name} size={48} />
            <div>
              <p className="font-semibold">{user.name}</p>
              <p className="text-sm text-muted">{user.email}</p>
            </div>
          </div>
          <form action={logout}><Submit variant="danger-soft" size="sm">Log out</Submit></form>
        </CardContent>
      </CardRoot>

      <Section title="Plans" action={<FormModal title="New plan" trigger="Add plan" action={savePlan} size="sm"><PlanFields /></FormModal>}>
        <div className="grid gap-3 sm:grid-cols-3">
          {planList.length === 0 && <p className="text-muted">No plans yet. A plan sets how many lessons a student has each month.</p>}
          {planList.map((p) => (
            <CardRoot key={p.id}>
              <CardContent className="flex flex-row items-center justify-between p-5">
                <div>
                  <p className="font-semibold">{p.name}</p>
                  <p className="text-sm text-muted">{p.lessons} lessons per month</p>
                </div>
                <FormModal title="Edit plan" trigger="Edit" action={savePlan} variant="tertiary" size="sm"><PlanFields p={p} /></FormModal>
              </CardContent>
            </CardRoot>
          ))}
        </div>
      </Section>

      <Section title="Google Meet">
        <CardRoot>
          <CardContent className="flex flex-row flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <p className="flex items-center gap-2 font-semibold">Google Calendar {user.google ? <Chip size="sm" color="success" variant="soft">Connected</Chip> : <Chip size="sm" variant="soft">Not connected</Chip>}</p>
              <p className="text-sm text-muted">
                {googleReady ? "Each class gets its own Meet link and shows up in your Google Calendar." : "Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env.local to enable Meet links."}
              </p>
            </div>
            {googleReady && <a href="/google" className={buttonVariants({ variant: user.google ? "tertiary" : "primary", size: "sm" })}>{user.google ? "Reconnect" : "Connect Google"}</a>}
          </CardContent>
        </CardRoot>
      </Section>

      <Section title="Register user">
        <CardRoot>
          <CardContent className="p-5">
            <form action={register} className="grid items-end gap-4 md:grid-cols-[1fr_1fr_1fr_auto]">
              <Field label="Name" name="name" required />
              <Field label="Email" name="email" type="email" required />
              <Field label="Password" name="password" type="password" required />
              <Submit>Register</Submit>
            </form>
            {created && <p className="mt-3 text-sm text-success">Created {created}.</p>}
            {exists && <p className="mt-3 text-sm text-danger">{exists} already exists.</p>}
          </CardContent>
        </CardRoot>
      </Section>
    </>
  );
}
