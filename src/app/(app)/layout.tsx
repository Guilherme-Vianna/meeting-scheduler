import { Box, Container } from "@mantine/core";
import { requireUser } from "@/lib/auth";
import { Nav } from "./nav";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  await requireUser();
  return (
    <>
      <Box component="header" style={{ borderBottom: "1px solid var(--mantine-color-default-border)" }}>
        <Container size="md" py="sm">
          <Nav />
        </Container>
      </Box>
      <Container size="md" py="xl">{children}</Container>
    </>
  );
}
