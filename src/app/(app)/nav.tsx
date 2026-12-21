"use client";

import { Anchor, Button, Group } from "@mantine/core";
import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  ["/students", "Students"],
  ["/users/new", "Register user"],
  ["/me", "My user"],
];

export function Nav() {
  const path = usePathname();
  return (
    <Group justify="space-between">
      <Anchor component={Link} href="/" fw={700} underline="never">Meeting Scheduler</Anchor>
      <Group gap={4}>
        {links.map(([href, label]) => (
          <Button key={href} component={Link} href={href} variant={path === href ? "light" : "subtle"} color={path === href ? undefined : "gray"}>
            {label}
          </Button>
        ))}
      </Group>
    </Group>
  );
}
