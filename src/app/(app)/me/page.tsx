import { requireUser } from "@/lib/auth";
import { logout } from "@/app/login/actions";

export default async function MePage() {
  const user = await requireUser();
  return (
    <form action={logout} className="flex flex-col items-start gap-3">
      <h1 className="text-xl font-semibold">My user</h1>
      <p>{user.name}</p>
      <p>{user.email}</p>
      <button>Log out</button>
    </form>
  );
}
