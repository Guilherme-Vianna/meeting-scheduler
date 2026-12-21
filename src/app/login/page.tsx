import { Button, Center, Paper, PasswordInput, Stack, Text, TextInput, Title } from "@mantine/core";
import { login } from "./actions";

const errors: Record<string, string> = {
  invalid: "Wrong email or password.",
  locked: "Too many attempts. Try again in 15 minutes.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;
  return (
    <Center mih="100vh" bg="var(--mantine-color-default-hover)">
      <Paper component="form" action={login} withBorder p="xl" w={360}>
        <Stack>
          <Title order={3}>Log in</Title>
          <TextInput name="email" type="email" label="Email" required />
          <PasswordInput name="password" label="Password" required />
          {typeof error === "string" && <Text c="red" size="sm">{errors[error]}</Text>}
          <Button type="submit">Log in</Button>
        </Stack>
      </Paper>
    </Center>
  );
}
