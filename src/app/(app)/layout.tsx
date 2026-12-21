import Link from "next/link";
import { requireUser } from "@/lib/auth";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  await requireUser();
  return (
    <>
      <nav className="flex gap-6 border-b px-6 py-3">
        <Link href="/" className="font-semibold">Meeting Scheduler</Link>
        <Link href="/students" className="ml-auto">Students</Link>
        <Link href="/users/new">Register user</Link>
        <Link href="/me">My user</Link>
      </nav>
      <main className="mx-auto w-full max-w-3xl p-6">{children}</main>
    </>
  );
}
