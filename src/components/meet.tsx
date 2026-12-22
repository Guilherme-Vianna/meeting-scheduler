"use client";

import { Button, ModalBackdrop, ModalBody, ModalContainer, ModalDialog, ModalFooter, ModalHeader, ModalHeading, ModalRoot } from "@heroui/react";
import { buttonVariants } from "@heroui/styles";
import { Check, Copy, MessageCircle, Video } from "lucide-react";
import { useState } from "react";
import { createClassMeet } from "@/actions/classes";
import { createMeeting } from "@/actions/google";
import type { ClassView } from "@/server/services/class-list";
import type { Key } from "@/lib/i18n";
import { useI18n } from "./i18n";
import { Field } from "./ui";
import { DayCalendar, TimeInput } from "./when-modal";

export function CopyButton({ value, label }: { value: string; label: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  return (
    <Button size="sm" variant="secondary" onPress={async () => { await navigator.clipboard.writeText(new URL(value, location.origin).href); setCopied(true); }}>
      {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? t("copied") : label}
    </Button>
  );
}

export function ShareCalendar({ path, phone }: { path: string; phone: string }) {
  const { t } = useI18n();
  return (
    <>
      <CopyButton value={path} label={t("copyStudentLink")} />
      {phone && (
        <Button size="sm" variant="secondary" isIconOnly aria-label={t("sendStudentLink")} onPress={() => window.open(`https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(t("whatsappCalendar", { url: location.origin + path }))}`, "_blank")}>
          <MessageCircle size={16} />
        </Button>
      )}
    </>
  );
}

function useMeet() {
  const { t } = useI18n();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Key>();
  const [link, setLink] = useState<string>();
  // Not a React transition: that would animate the page over the open modal
  const run = async (create: () => Promise<{ link?: string; error?: Key }>) => {
    setPending(true);
    const result = await create().catch(() => ({ link: undefined, error: "meet_failed" as const }));
    setLink(result.link);
    setError(result.error);
    setPending(false);
    return result;
  };
  return {
    pending,
    run,
    link,
    setError,
    reset: () => { setError(undefined); setLink(undefined); },
    status: (
      <>
        {link && (
          <div className="flex flex-wrap items-center gap-2">
            <a href={link} target="_blank" rel="noreferrer" className="text-sm font-medium wrap-anywhere text-accent">{link}</a>
            <CopyButton value={link} label={t("copyLink")} />
          </div>
        )}
        {error && <p role="alert" className="rounded-lg bg-danger/12 p-3 text-sm text-danger">{t(error)}</p>}
      </>
    ),
  };
}

const green = "bg-success text-success-foreground hover:bg-success-hover";

// Opens the class's Meet. When the page has no link yet, it is fetched on click; the modal shows only what went wrong.
export function GiveClass({ c }: { c: ClassView }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const meet = useMeet();
  const give = async () => {
    const tab = window.open("", "_blank"); // opened before the wait, or the browser blocks it
    const { link } = await meet.run(() => createClassMeet(c.id));
    if (tab && link) tab.location.href = link;
    else {
      tab?.close();
      setOpen(true);
    }
  };
  const label = <><Video size={16} /> {t("giveClass")}</>;
  if (c.meetLink && !open) return <a href={c.meetLink} target="_blank" rel="noreferrer" className={`${buttonVariants({ size: "sm" })} ${green}`}>{label}</a>;
  return (
    <>
      <Button size="sm" className={green} isPending={meet.pending} onPress={give}>{label}</Button>
      <ModalRoot isOpen={open} onOpenChange={setOpen}>
        <ModalBackdrop>
          <ModalContainer>
            <ModalDialog>
              <ModalHeader className="flex-col items-start gap-1">
                <ModalHeading>{c.student}</ModalHeading>
                <p className="text-sm text-muted">{c.day} · {c.time}</p>
              </ModalHeader>
              <ModalBody className="py-2">{meet.status}</ModalBody>
              <ModalFooter><Button slot="close" variant="tertiary">{t("close")}</Button></ModalFooter>
            </ModalDialog>
          </ModalContainer>
        </ModalBackdrop>
      </ModalRoot>
    </>
  );
}

export function ClassMeet({ c }: { c: ClassView }) {
  const { t } = useI18n();
  const meet = useMeet();
  if (c.meetLink)
    return (
      <div className="flex flex-wrap gap-2">
        <a href={c.meetLink} target="_blank" rel="noreferrer" className={`${buttonVariants({ size: "sm" })} ${green}`}><Video size={16} /> {t("giveClass")}</a>
        <CopyButton value={c.meetLink} label={t("copyLink")} />
      </div>
    );
  return (
    <div className="flex flex-col gap-2">
      {!meet.link && (
        <Button
          size="sm"
          variant="secondary"
          className="self-start"
          isPending={meet.pending}
          onPress={() => meet.run(() => createClassMeet(c.id))}
        >
          <Video size={16} /> {t("createMeet")}
        </Button>
      )}
      {!meet.link && c.email && <p className="text-xs text-muted">{t("meetInvite", { email: c.email })}</p>}
      {meet.status}
    </div>
  );
}

export function MeetingModal({ timeZone, day: initialDay }: { timeZone: string; day?: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [day, setDay] = useState(initialDay);
  const meet = useMeet();
  // Trying again keeps the id, so Google never gets a second meeting
  const [attempt, setAttempt] = useState<{ id: string; sent: string }>();

  const submit = (form: FormData) => {
    const [start, end] = ["start", "end"].map((name) => `${day}T${String(form.get(name)).slice(0, 5)}:00`);
    const emails = [...new Set(String(form.get("participants")).split(/[\s,;]+/).filter(Boolean))];
    if (end <= start) return meet.setError("meet_endBeforeStart");
    if (!emails.every((e) => /^[^@\s]+@[^@\s]+\.[^@\s.]+$/.test(e))) return meet.setError("meet_badEmail");
    const draft = { title: String(form.get("title")).trim(), start, end, timeZone, emails };
    const sent = JSON.stringify(draft);
    const { id, sent: before } = attempt ?? { id: crypto.randomUUID().replaceAll("-", ""), sent };
    setAttempt({ id, sent });
    meet.run(() => createMeeting(id, draft, before !== sent));
  };
  const toggle = (o: boolean) => {
    if (meet.pending) return;
    setOpen(o);
    if (!o) return;
    setDay(initialDay);
    setAttempt(undefined);
    meet.reset();
  };

  return (
    <ModalRoot isOpen={open} onOpenChange={toggle}>
      <Button size="sm" variant="secondary">{t("newMeeting")}</Button>
      <ModalBackdrop>
        <ModalContainer>
          <ModalDialog>
            <form onSubmit={(e) => { e.preventDefault(); submit(new FormData(e.currentTarget)); }} className="flex min-h-0 flex-col">
              <ModalHeader><ModalHeading>{t(meet.link ? "meetingCreated" : "newMeeting")}</ModalHeading></ModalHeader>
              <ModalBody className="flex flex-col gap-4 py-2">
                {!meet.link && (
                  <>
                    <Field label={t("meetingTitle")} name="title" required />
                    <DayCalendar label={t("day")} value={day} onChange={setDay} />
                    <div className="flex justify-center gap-4">
                      <TimeInput label={t("start")} name="start" defaultValue="19:00" />
                      <TimeInput label={t("end")} name="end" defaultValue="20:00" />
                    </div>
                    <Field label={t("participants")} name="participants" placeholder="ana@email.com, joao@email.com" />
                  </>
                )}
                {meet.status}
              </ModalBody>
              <ModalFooter>
                <Button slot="close" variant="tertiary" isDisabled={meet.pending}>{t(meet.link ? "close" : "cancel")}</Button>
                {!meet.link && <Button type="submit" isDisabled={!day} isPending={meet.pending}>{t("newMeeting")}</Button>}
              </ModalFooter>
            </form>
          </ModalDialog>
        </ModalContainer>
      </ModalBackdrop>
    </ModalRoot>
  );
}
