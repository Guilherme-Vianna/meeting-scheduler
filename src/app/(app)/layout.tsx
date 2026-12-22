import { Suspense, ViewTransition } from "react";
import { GoogleProvider } from "@/components/google-account";
import { GoogleSync } from "@/components/google-sync";
import { requireUser } from "@/server/services/auth";
import { pendingSync } from "@/server/services/google";
import { Nav } from "./nav";

async function Sync({ userId }: { userId: number }) {
  return <GoogleSync pending={(await pendingSync(userId)).map((p) => p.eventId)} />;
}

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { id, googleEmail } = await requireUser();
  return (
    <GoogleProvider userId={id} email={googleEmail}>
      <div className="md:flex">
        <Nav />
        <main className="mx-auto w-full max-w-6xl min-w-0 px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-10 md:py-10">
          <ViewTransition>{children}</ViewTransition>
        </main>
      </div>
      {process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID && <Suspense><Sync userId={id} /></Suspense>}
    </GoogleProvider>
  );
}
