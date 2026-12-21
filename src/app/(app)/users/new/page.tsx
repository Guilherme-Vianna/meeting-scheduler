import { redirect } from "next/navigation";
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
  redirect(`/users/new?${user ? "created" : "exists"}=${encodeURIComponent(email)}`);
}

export default async function NewUserPage({ searchParams }: PageProps<"/users/new">) {
  const { created, exists } = await searchParams;
  return (
    <form action={register} className="flex max-w-sm flex-col gap-3">
      <h1 className="text-xl font-semibold">Register user</h1>
      <input name="name" placeholder="Name" required />
      <input name="email" type="email" placeholder="Email" required />
      <input name="password" type="password" placeholder="Password" minLength={8} required />
      {created && <p className="text-green-700">Created {created}.</p>}
      {exists && <p className="text-red-600">{exists} already exists.</p>}
      <button>Register</button>
    </form>
  );
}
