import { Button, Paper, Stack, Text, Title } from "@mantine/core";
import { requireUser } from "@/lib/auth";
import { logout } from "@/app/login/actions";

export default async function MePage() {
  const user = await requireUser();
  return (
    <Paper component="form" action={logout} withBorder p="xl" maw={420}>
      <Stack align="flex-start">
        <Title order={3}>My user</Title>
        <div>
          <Text fw={500}>{user.name}</Text>
          <Text c="dimmed">{user.email}</Text>
        </div>
        <Button type="submit" variant="light" color="red">Log out</Button>
      </Stack>
    </Paper>
  );
}
