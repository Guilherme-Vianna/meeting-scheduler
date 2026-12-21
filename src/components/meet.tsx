"use client";

import { Button, ModalBackdrop, ModalBody, ModalContainer, ModalDialog, ModalFooter, ModalHeader, ModalHeading, ModalRoot } from "@heroui/react";
import { buttonVariants } from "@heroui/styles";
import { Check, Copy, MessageCircle, Video } from "lucide-react";
import Script from "next/script";
import { useState } from "react";
import { saveClassMeet, saveMeeting } from "@/app/(app)/actions";
import type { ClassView } from "@/lib/classes";
import { authorize, createMeeting, MeetError, type Draft, type Meet } from "@/lib/google-meet";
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

// Creates the event in the user's Google Calendar, then saves it in the app. Saving again never creates another event.
function useMeet(userId: number, save: (meet: Meet, draft: Draft) => Promise<void>) {
  const { t } = useI18n();
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Key>();
  const [attempt, setAttempt] = useState<{ id: string; sent: string }>();
  const [created, setCreated] = useState<{ meet: Meet; draft: Draft }>();

  // Not a React transition: that would animate the page over the open modal
  const run = async (work: () => Promise<void>) => {
    setPending(true);
    await work();
    setPending(false);
  };
  const store = async (meet: Meet, draft: Draft) => {
    const saving = () => save(meet, draft);
    await saving().catch(saving).then(() => setError(undefined), () => setError("meet_unsaved"));
  };
  const create = (draft: Draft) =>
    run(async () => {
      setError(undefined);
      try {
        const accessToken = await authorize(userId);
        const sent = JSON.stringify(draft);
        const current = attempt ?? { id: crypto.randomUUID().replaceAll("-", ""), sent };
        setAttempt(current);
        const meet = await createMeeting(accessToken, current.id, draft, current.sent !== sent);
        setCreated({ meet, draft });
        await store(meet, draft);
      } catch (e) {
        setError(e instanceof MeetError ? e.key : "meet_failed");
      }
    });

  return {
    ready,
    pending,
    create,
    setError,
    link: created?.meet.meetLink,
    unsaved: Boolean(created && error),
    reset: () => { setError(undefined); setAttempt(undefined); setCreated(undefined); },
    status: (
      <>
        <Script src="https://accounts.google.com/gsi/client" onReady={() => setReady(true)} onError={() => setError("meet_script")} />
        {created && (
          <div className="flex flex-wrap items-center gap-2">
            <a href={created.meet.meetLink} target="_blank" rel="noreferrer" className="text-sm font-medium wrap-anywhere text-accent">{created.meet.meetLink}</a>
            <CopyButton value={created.meet.meetLink} label={t("copyLink")} />
          </div>
        )}
        {error && <p role="alert" className="rounded-lg bg-danger/12 p-3 text-sm text-danger">{t(error)}</p>}
        {created && error && <Button size="sm" isPending={pending} className="self-start" onPress={() => run(() => store(created.meet, created.draft))}>{t("saveAgain")}</Button>}
      </>
    ),
  };
}

const green = "bg-success text-success-foreground hover:bg-success-hover";

// Opens the class's Meet, or a modal to create it first
export function GiveClass({ c }: { c: ClassView }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const label = <><Video size={16} /> {t("giveClass")}</>;
  if (c.meetLink && !open) return <a href={c.meetLink} target="_blank" rel="noreferrer" className={`${buttonVariants({ size: "sm" })} ${green}`}>{label}</a>;
  return (
    <ModalRoot isOpen={open} onOpenChange={setOpen}>
      <Button size="sm" className={green}>{label}</Button>
      <ModalBackdrop>
        <ModalContainer>
          <ModalDialog>
            <ModalHeader className="flex-col items-start gap-1">
              <ModalHeading>{c.student}</ModalHeading>
              <p className="text-sm text-muted">{c.day} · {c.time}</p>
            </ModalHeader>
            <ModalBody className="py-2"><ClassMeet c={c} /></ModalBody>
            <ModalFooter><Button slot="close" variant="tertiary">{t("close")}</Button></ModalFooter>
          </ModalDialog>
        </ModalContainer>
      </ModalBackdrop>
    </ModalRoot>
  );
}

export function ClassMeet({ c }: { c: ClassView }) {
  const { t } = useI18n();
  const meet = useMeet(c.userId, (m) => saveClassMeet(c.id, m));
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
          isDisabled={!meet.ready}
          isPending={meet.pending}
          onPress={() => meet.create({
            title: t("classWith", { name: c.student }),
            start: c.startsAt.toISOString(),
            end: new Date(c.startsAt.getTime() + c.minutes * 60000).toISOString(),
            emails: c.email ? [c.email] : [],
          })}
        >
          <Video size={16} /> {t("createMeet")}
        </Button>
      )}
      {!meet.link && c.email && <p className="text-xs text-muted">{t("meetInvite", { email: c.email })}</p>}
      {meet.status}
    </div>
  );
}

export function MeetingModal({ userId, timeZone, day: initialDay }: { userId: number; timeZone: string; day?: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [day, setDay] = useState(initialDay);
  const meet = useMeet(userId, saveMeeting);

  const submit = (form: FormData) => {
    const [start, end] = ["start", "end"].map((name) => `${day}T${String(form.get(name)).slice(0, 5)}:00`);
    const emails = [...new Set(String(form.get("participants")).split(/[\s,;]+/).filter(Boolean))];
    if (end <= start) return meet.setError("meet_endBeforeStart");
    if (!emails.every((e) => /^[^@\s]+@[^@\s]+\.[^@\s.]+$/.test(e))) return meet.setError("meet_badEmail");
    meet.create({ title: String(form.get("title")).trim(), start, end, timeZone, emails });
  };
  const toggle = (o: boolean) => {
    if (meet.pending) return;
    setOpen(o);
    if (!o || meet.unsaved) return;
    setDay(initialDay);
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
                {!meet.link && <Button type="submit" isDisabled={!day || !meet.ready} isPending={meet.pending}>{t("newMeeting")}</Button>}
              </ModalFooter>
            </form>
          </ModalDialog>
        </ModalContainer>
      </ModalBackdrop>
    </ModalRoot>
  );
}
