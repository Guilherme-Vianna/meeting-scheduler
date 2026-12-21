"use client";

import { Button, CardRoot, Chip, ModalBackdrop, ModalBody, ModalContainer, ModalDialog, ModalHeader, ModalHeading, ModalRoot, ModalTrigger } from "@heroui/react";
import { CalendarClock, Check, Clock, MessageCircle, RotateCcw, Ticket, UserX } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import { addClass, reschedule, saveLesson, setStatus, whatsappLink } from "@/app/(app)/actions";
import type { ClassView } from "@/lib/classes";
import type { Status } from "@/lib/db";
import { useI18n } from "./i18n";
import { Field, FormModal, Submit } from "./ui";
import { WhenModal } from "./when-modal";

const chips = { scheduled: "default", done: "success", missed: "danger", makeup: "warning" } as const;

export function StatusChip({ status }: { status: Status }) {
  const { t } = useI18n();
  return <Chip size="sm" color={chips[status]} variant="soft">{t(`status_${status}`)}</Chip>;
}

async function openTab(get: () => Promise<string>) {
  const tab = window.open("", "_blank");
  const url = await get();
  if (tab) tab.location.href = url;
}

export function ShareButton({ id, compact }: { id: number; compact?: boolean }) {
  const { t } = useI18n();
  return (
    <Button size="sm" variant="secondary" isIconOnly={compact} aria-label={t("sendWhatsapp")} onPress={() => openTab(() => whatsappLink(id))}>
      <MessageCircle size={16} />
      {!compact && "WhatsApp"}
    </Button>
  );
}

function LessonFields({ c, notes }: { c: ClassView; notes: boolean }) {
  const { t } = useI18n();
  return (
    <>
      <input type="hidden" name="id" value={c.id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("subject")} name="subject" defaultValue={c.subject} />
        <Field label={t("topic")} name="topic" defaultValue={c.topic} />
      </div>
      {notes && <Field label={t("notes")} name="notes" defaultValue={c.notes} multiline />}
    </>
  );
}

export function MarkButtons({ c, onDone }: { c: ClassView; onDone?: () => void }) {
  const { t } = useI18n();
  const [pending, start] = useTransition();
  const mark = (status: Status) => start(async () => { await setStatus(c.id, status); onDone?.(); });
  return (
    <>
      <FormModal title={t("finishClass", { name: c.student })} trigger={<><Check size={16} /> {t("markDone")}</>} action={async (form) => { await saveLesson(form); onDone?.(); }} size="sm">
        <input type="hidden" name="done" value="1" />
        <LessonFields c={c} notes />
      </FormModal>
      <Button size="sm" variant="danger-soft" isDisabled={pending} onPress={() => mark("missed")}><UserX size={16} /> {t("markMissed")}</Button>
      <Button size="sm" variant="secondary" isDisabled={pending} onPress={() => mark("makeup")}><Ticket size={16} /> {t("markMakeup")}</Button>
    </>
  );
}

function MakeupButton({ c }: { c: ClassView }) {
  const { t } = useI18n();
  return (
    <WhenModal title={t("makeupFor", { name: c.student })} trigger={t("scheduleMakeup")} action={addClass} variant="secondary" time={c.local.slice(11)}>
      <input type="hidden" name="studentId" value={c.studentId} />
      <input type="hidden" name="makeupOf" value={c.id} />
    </WhenModal>
  );
}

export function MakeupList({ credits, showStudent }: { credits: ClassView[]; showStudent?: boolean }) {
  const { t } = useI18n();
  if (!credits.length) return <p className="text-sm text-muted">{t("noMakeups")}</p>;
  return (
    <CardRoot className="gap-0 divide-y divide-separator p-0">
      {credits.map((c) => (
        <div key={c.id} className="flex items-center gap-3 px-5 py-3">
          <Ticket size={18} className="shrink-0 text-warning" />
          <p className="min-w-0 flex-1 text-sm">
            {showStudent && <Link href={`/students/${c.studentId}`} className="block truncate font-semibold">{c.student}</Link>}
            <span className="text-muted">{t("fromClass", { when: `${c.day} · ${c.time.split("–")[0]}` })}</span>
          </p>
          <MakeupButton c={c} />
        </div>
      ))}
    </CardRoot>
  );
}

export function ClassItem({ c, variant }: { c: ClassView; variant?: "week" | "month" }) {
  const { t } = useI18n();
  const studentPage = `/students/${c.studentId}`;
  const onStudentPage = usePathname() === studentPage;
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  return (
    <ModalRoot isOpen={open} onOpenChange={setOpen}>
      <ModalTrigger
        aria-label={variant === "month" ? `${c.day} ${c.time}` : undefined}
        className={
          variant === "month"
            ? "mt-1 block w-full cursor-pointer rounded-md bg-accent-soft py-1 text-xs font-medium tabular-nums transition hover:bg-accent hover:text-accent-foreground"
            : variant === "week"
            ? `block h-full w-full overflow-hidden rounded-lg border-l-4 px-2 py-1 text-xs transition hover:brightness-95 ${c.status === "done" ? "border-success bg-success/10" : c.status === "scheduled" ? "border-accent bg-accent-soft" : "border-warning bg-warning/12 line-through"}`
            : "flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg py-1 outline-none"
        }
      >
        {variant === "month" ? c.time.split("–")[0] : variant === "week" ? (
          <>
            <p className="truncate font-semibold">{c.student}</p>
            <p className="truncate text-muted">{c.time}</p>
          </>
        ) : (
          <>
            <span className="w-14 shrink-0 text-sm font-medium tabular-nums">{c.time.split("–")[0]}</span>
            <span className="min-w-0">
              <span className="block truncate font-semibold">{c.student}</span>
              <span className="block truncate text-sm text-muted">{[`${c.minutes} min`, c.subject, c.topic].filter(Boolean).join(" · ")}</span>
              {c.notes && <span className="block truncate text-sm text-muted italic">{c.notes}</span>}
            </span>
          </>
        )}
      </ModalTrigger>
      {/* Unmounted when closed: Next keeps the previous page alive, and its modal would stay over the new one */}
      {open && <ModalBackdrop>
        <ModalContainer>
          <ModalDialog>
            <ModalHeader className="flex-col items-start gap-1">
              <div className="flex items-center gap-2">
                <ModalHeading>{c.student}</ModalHeading>
                <StatusChip status={c.status} />
                {c.makeupOf && <Chip size="sm" variant="soft" color="accent">{t("makeupClass")}</Chip>}
              </div>
              <p className="flex items-center gap-1.5 text-sm text-muted"><Clock size={14} /> {c.day} · {c.time}</p>
              {c.movedFrom && <p className="text-xs text-muted">{t("movedFrom", { when: c.movedFrom })}</p>}
            </ModalHeader>
            <ModalBody className="flex flex-col gap-5 pb-2">
              <div className="flex flex-wrap gap-2">
                <ShareButton id={c.id} />
                {c.status === "scheduled" ? (
                  <>
                    <MarkButtons c={c} onDone={() => setOpen(false)} />
                    <WhenModal title={t("rescheduleName", { name: c.student })} trigger={<><CalendarClock size={16} /> {t("reschedule")}</>} action={reschedule} variant="secondary" day={c.local.slice(0, 10)} time={c.local.slice(11)} onDone={() => setOpen(false)}>
                      <input type="hidden" name="id" value={c.id} />
                    </WhenModal>
                  </>
                ) : (
                  <Button size="sm" variant="tertiary" isPending={pending} onPress={() => start(async () => { await setStatus(c.id, "scheduled"); setOpen(false); })}><RotateCcw size={16} /> {t("reopen")}</Button>
                )}
              </div>

              <form action={async (form) => { await saveLesson(form); setOpen(false); }} className="flex flex-col gap-4">
                <LessonFields c={c} notes={c.status !== "scheduled"} />
                <Submit size="sm" variant="secondary" className="self-end">{t("save")}</Submit>
              </form>
              {!onStudentPage && <Link href={studentPage} onClick={() => setOpen(false)} className="text-sm font-medium text-accent">{t("openStudent")} →</Link>}
            </ModalBody>
          </ModalDialog>
        </ModalContainer>
      </ModalBackdrop>}
    </ModalRoot>
  );
}
