import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { syncUser } from "@/server/services/google";

export const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
export const refresh = () => revalidatePath("/", "layout");

// After any change to students or classes: Google Calendar is updated once the answer is sent, so nobody waits for it
export function changed(userId: number) {
  refresh();
  after(() => syncUser(userId));
}
