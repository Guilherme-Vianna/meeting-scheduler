import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { getI18n } from "@/lib/lang";
import { requireUser } from "@/server/services/auth";
import { connect, syncUser } from "@/server/services/google";

// Google sends the user back here after the authorization started in connectGoogle()
export async function GET(request: Request) {
  const user = await requireUser();
  const { origin, pathname, searchParams } = new URL(request.url);
  const store = await cookies();
  const state = store.get("google_state")?.value;
  store.delete("google_state");
  if (!state || state !== searchParams.get("state")) redirect("/settings?google=google_failed");
  const code = searchParams.get("code");
  if (!code) redirect("/settings?google=meet_denied");
  const { lang } = await getI18n();
  const error = await connect(user.id, user.googleEmail, code, origin + pathname, state.endsWith("change"), lang).then(
    () => null,
    (e) => (e.key === "meet_denied" || e.key === "meet_otherAccount" ? e.key : "google_failed"),
  );
  if (error) redirect(`/settings?google=${error}`);
  after(() => syncUser(user.id));
  redirect("/settings");
}
