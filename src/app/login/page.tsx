import { CardContent, CardRoot } from "@heroui/react";
import { Logo } from "@/components/bits";
import { Field, Submit } from "@/components/ui";
import { login } from "./actions";

const errors: Record<string, string> = {
  invalid: "Wrong email or password.",
  locked: "Too many attempts. Try again in 15 minutes.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;
  return (
    <main className="grid min-h-dvh place-items-center bg-[radial-gradient(ellipse_at_top,var(--accent-soft),transparent_60%)] p-4">
      <CardRoot className="w-full max-w-sm">
        <CardContent className="p-8">
          <Logo />
          <p className="mt-3 mb-6 text-muted">Log in to plan your classes.</p>
          <form action={login} className="flex flex-col gap-4">
            <Field label="Email" name="email" type="email" required />
            <Field label="Password" name="password" type="password" required />
            {typeof error === "string" && <p className="text-sm text-danger">{errors[error]}</p>}
            <Submit className="mt-2">Log in</Submit>
          </form>
        </CardContent>
      </CardRoot>
    </main>
  );
}
