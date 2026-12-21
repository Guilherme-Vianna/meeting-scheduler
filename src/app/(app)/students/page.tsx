import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db, students } from "@/lib/db";

async function addStudent(form: FormData) {
  "use server";
  const user = await requireUser();
  const field = (name: string) => String(form.get(name)).trim();
  await db.insert(students).values({ userId: user.id, name: field("name"), email: field("email"), phone: field("phone") });
  revalidatePath("/students");
}

export default async function StudentsPage() {
  const user = await requireUser();
  const list = await db.select().from(students).where(eq(students.userId, user.id)).orderBy(students.name);
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-semibold">Students</h1>
      <form action={addStudent} className="flex flex-wrap gap-2">
        <input name="name" placeholder="Name" required />
        <input name="email" type="email" placeholder="Email" required />
        <input name="phone" type="tel" placeholder="Phone" required />
        <button>Add</button>
      </form>
      <table className="text-left">
        <tbody>
          {list.map((s) => (
            <tr key={s.id} className="border-t">
              <td className="py-2">{s.name}</td>
              <td>{s.email}</td>
              <td>{s.phone}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
