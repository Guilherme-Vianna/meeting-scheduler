import { Suspense, ViewTransition } from "react";
import Link from "next/link";
import { getI18n } from "@/lib/lang";
import { requireUser } from "@/server/services/auth";
import { countPending } from "@/server/services/google";
import { Nav } from "./nav";

async function GoogleNotice({ userId }: { userId: number }) {
  const [n, { t }] = await Promise.all([countPending(userId), getI18n()]);
  return n > 0 && (
    <Link href="/settings" className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-4 z-10 rounded-lg border bg-surface p-3 text-sm shadow-lg md:bottom-6 md:left-auto md:max-w-sm">{t("syncNotice", { n })}</Link>
  );
}

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { id, googleConnected } = await requireUser();
  return (
    <>
      <div className="md:flex">
        <Nav />
        <main className="mx-auto w-full max-w-6xl min-w-0 px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-10 md:py-10">
          <ViewTransition>{children}</ViewTransition>
        </main>
      </div>
      {process.env.GOOGLE_CLIENT_SECRET && !googleConnected && <Suspense><GoogleNotice userId={id} /></Suspense>}
    </>
  );
}
