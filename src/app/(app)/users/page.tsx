import { CardContent, CardRoot } from "@heroui/react";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/bits";
import { Field, Submit } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { db, users } from "@/lib/db";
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
  const { created, exists } = await searchParams;

  return (
    <>
      <PageHeader title="Register user" subtitle="New users log in with this email and password, and only see their own students" />
      <CardRoot className="max-w-md">
        <CardContent className="p-6">
          <form action={register} className="flex flex-col gap-4">
            <Field label="Name" name="name" required />
            <Field label="Email" name="email" type="email" required />
            <Field label="Password" name="password" type="password" required />
            <Submit className="mt-2 self-start">Register</Submit>
          </form>
          {created && <p className="mt-3 text-sm text-success">Created {created}.</p>}
          {exists && <p className="mt-3 text-sm text-danger">{exists} already exists.</p>}
        </CardContent>
      </CardRoot>
    </>
  );
}
