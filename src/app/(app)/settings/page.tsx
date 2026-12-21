import { CardContent, CardRoot } from "@heroui/react";
import { Initials, PageHeader, Section } from "@/components/bits";
import { ThemePicker } from "@/components/theme-picker";
import { Submit } from "@/components/ui";
import { logout } from "@/app/login/actions";
import { requireUser } from "@/lib/auth";

export default async function SettingsPage() {
  const user = await requireUser();

  return (
    <>
      <PageHeader title="Settings" />
      <CardRoot>
        <CardContent className="flex flex-row items-center justify-between gap-4 p-5">
          <div className="flex items-center gap-3">
            <Initials name={user.name} size={48} />
            <div>
              <p className="font-semibold">{user.name}</p>
              <p className="text-sm text-muted">{user.email}</p>
            </div>
          </div>
          <form action={logout}><Submit variant="danger-soft" size="sm">Log out</Submit></form>
        </CardContent>
      </CardRoot>

      <Section title="Color theme">
        <CardRoot><CardContent className="p-5"><ThemePicker /></CardContent></CardRoot>
      </Section>
    </>
  );
}
