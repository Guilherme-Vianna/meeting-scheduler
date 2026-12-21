import { ViewTransition } from "react";
import { requireUser } from "@/lib/auth";
import { Nav } from "./nav";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  await requireUser();
  return (
    <div className="md:flex">
      <Nav />
      <main className="mx-auto w-full max-w-6xl min-w-0 px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-10 md:py-10">
        <ViewTransition>{children}</ViewTransition>
      </main>
    </div>
  );
}
