"use client";

import { Button, Chip, Input, ModalBackdrop, ModalBody, ModalContainer, ModalDialog, ModalHeader, ModalHeading, ModalRoot, ModalTrigger, Separator } from "@heroui/react";
import { Check, Clock, MessageCircle, MoveRight, RotateCcw, UserX } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { reschedule, setStatus, whatsappLink } from "@/app/(app)/actions";
import type { ClassView } from "@/lib/classes";
import type { Status } from "@/lib/db";
import { Submit } from "./ui";

const chips: Record<Status, [string, "default" | "success" | "warning" | "danger"]> = {
  scheduled: ["Scheduled", "default"],
  done: ["Done", "success"],
  missed: ["Missed", "warning"],
  lost: ["No make-up", "danger"],
};

export function StatusChip({ status }: { status: Status }) {
  const [label, color] = chips[status];
  return <Chip size="sm" color={color} variant="soft">{label}</Chip>;
}

async function openTab(get: () => Promise<string>) {
  const tab = window.open("", "_blank");
  const url = await get();
  if (tab) tab.location.href = url;
}

export function ShareButton({ id, compact }: { id: number; compact?: boolean }) {
  return (
    <Button size="sm" variant="secondary" isIconOnly={compact} aria-label="Send on WhatsApp" onPress={() => openTab(() => whatsappLink(id))}>
      <MessageCircle size={16} />
      {!compact && "WhatsApp"}
    </Button>
  );
}

export function DoneButton({ id }: { id: number }) {
  const [pending, start] = useTransition();
  return (
    <Button size="sm" isPending={pending} onPress={() => start(() => setStatus(id, "done"))}>
      <Check size={16} /> Done
    </Button>
  );
}

export function ClassItem({ c, calendar }: { c: ClassView; calendar?: boolean }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const act = (status: Status) => start(async () => { await setStatus(c.id, status); setOpen(false); });

  return (
    <ModalRoot isOpen={open} onOpenChange={setOpen}>
      <ModalTrigger
        className={
          calendar
            ? `block h-full w-full overflow-hidden rounded-lg border-l-4 px-2 py-1 text-xs transition hover:brightness-95 ${c.status === "done" ? "border-success bg-success/10" : c.status === "scheduled" ? "border-accent bg-accent-soft" : "border-warning bg-warning/12 line-through"}`
            : "flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg py-1 outline-none"
        }
      >
        {calendar ? (
          <>
            <p className="truncate font-semibold">{c.student}</p>
            <p className="truncate text-muted">{c.time}</p>
          </>
        ) : (
          <>
            <span className="w-14 shrink-0 text-sm font-medium tabular-nums">{c.time.split("–")[0]}</span>
            <span className="min-w-0">
              <span className="block truncate font-semibold">{c.student}</span>
              <span className="block truncate text-sm text-muted">{c.minutes} min</span>
            </span>
          </>
        )}
      </ModalTrigger>
      <ModalBackdrop>
        <ModalContainer>
          <ModalDialog>
            <ModalHeader className="flex-col items-start gap-1">
              <div className="flex items-center gap-2">
                <ModalHeading>{c.student}</ModalHeading>
                <StatusChip status={c.status} />
                {c.makeupOf && <Chip size="sm" variant="soft" color="accent">Make-up</Chip>}
              </div>
              <p className="flex items-center gap-1.5 text-sm text-muted"><Clock size={14} /> {c.day} · {c.time}</p>
              {c.movedFrom && <p className="text-xs text-muted">Moved from {c.movedFrom}</p>}
            </ModalHeader>
            <ModalBody className="flex flex-col gap-5 pb-2">
              <div className="flex flex-wrap gap-2">
                <ShareButton id={c.id} />
                {c.status === "scheduled" ? (
                  <>
                    <Button size="sm" isPending={pending} onPress={() => act("done")}><Check size={16} /> Mark as done</Button>
                    <Button size="sm" variant="danger-soft" isDisabled={pending} onPress={() => act("missed")}><UserX size={16} /> Student missed</Button>
                  </>
                ) : (
                  <>
                    {c.status === "missed" && !c.makeupOf && <Button size="sm" variant="danger-soft" isDisabled={pending} onPress={() => act("lost")}>No make-up</Button>}
                    <Button size="sm" variant="tertiary" isDisabled={pending} onPress={() => act("scheduled")}><RotateCcw size={16} /> Reopen</Button>
                  </>
                )}
              </div>

              <Separator />
              <form action={async (f) => { await reschedule(f); setOpen(false); }} className="flex items-end gap-2">
                <input type="hidden" name="id" value={c.id} />
                <label className="flex flex-1 flex-col gap-1.5 text-sm font-medium">
                  Move to
                  <Input type="datetime-local" name="at" defaultValue={c.local} required />
                </label>
                <Submit variant="secondary"><MoveRight size={16} /> Move</Submit>
              </form>
              <Link href={`/students/${c.studentId}`} className="text-sm font-medium text-accent">Open student →</Link>
            </ModalBody>
          </ModalDialog>
        </ModalContainer>
      </ModalBackdrop>
    </ModalRoot>
  );
}
