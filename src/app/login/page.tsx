import { login } from "./actions";

const errors: Record<string, string> = {
  invalid: "Wrong email or password.",
  locked: "Too many attempts. Try again in 15 minutes.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;
  return (
    <main className="mx-auto mt-24 w-full max-w-sm p-4">
      <h1 className="mb-4 text-xl font-semibold">Log in</h1>
      <form action={login} className="flex flex-col gap-3">
        <input name="email" type="email" placeholder="Email" required />
        <input name="password" type="password" placeholder="Password" required />
        {typeof error === "string" && <p className="text-red-600">{errors[error]}</p>}
        <button>Log in</button>
      </form>
    </main>
  );
}
