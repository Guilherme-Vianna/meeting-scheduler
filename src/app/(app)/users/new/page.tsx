import { Button, Paper, PasswordInput, Stack, Text, TextInput, Title } from "@mantine/core";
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
    <Paper component="form" action={register} withBorder p="xl" maw={420}>
      <Stack>
        <Title order={3}>Register user</Title>
        <TextInput name="name" label="Name" required />
        <TextInput name="email" type="email" label="Email" required />
        <PasswordInput name="password" label="Password" minLength={8} required />
        {created && <Text c="teal" size="sm">Created {created}.</Text>}
        {exists && <Text c="red" size="sm">{exists} already exists.</Text>}
        <Button type="submit">Register</Button>
      </Stack>
    </Paper>
  );
}
