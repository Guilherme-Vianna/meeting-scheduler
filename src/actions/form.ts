import { revalidatePath } from "next/cache";

export const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
export const refresh = () => revalidatePath("/", "layout");
