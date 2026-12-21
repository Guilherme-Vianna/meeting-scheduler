import { Button, Group, Paper, Stack, Table, TableTbody, TableTd, TableTh, TableThead, TableTr, TextInput, Title } from "@mantine/core";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db, students } from "@/lib/db";

async function addStudent(form: FormData) {
  "use server";
  const user = await requireUser();
  const field = (name: string) => String(form.get(name)).trim();
  await db.insert(students).values({ userId: user.id, name: field("name"), email: field("email"), phone: field("phone") });
  revalidatePath("/students");
}

export default async function StudentsPage() {
  const user = await requireUser();
  const list = await db.select().from(students).where(eq(students.userId, user.id)).orderBy(students.name);
  return (
    <Stack>
      <Title order={3}>Students</Title>
      <Paper component="form" action={addStudent} withBorder p="md">
        <Group align="flex-end">
          <TextInput name="name" label="Name" required flex={1} />
          <TextInput name="email" type="email" label="Email" required flex={1} />
          <TextInput name="phone" type="tel" label="Phone" required flex={1} />
          <Button type="submit">Add</Button>
        </Group>
      </Paper>
      <Paper withBorder>
        <Table highlightOnHover verticalSpacing="sm" horizontalSpacing="md">
          <TableThead>
            <TableTr><TableTh>Name</TableTh><TableTh>Email</TableTh><TableTh>Phone</TableTh></TableTr>
          </TableThead>
          <TableTbody>
            {list.map((s) => (
              <TableTr key={s.id}><TableTd>{s.name}</TableTd><TableTd>{s.email}</TableTd><TableTd>{s.phone}</TableTd></TableTr>
            ))}
          </TableTbody>
        </Table>
      </Paper>
    </Stack>
  );
}
