"use client";

import { Button, type ButtonProps, Calendar, Label, ModalBackdrop, ModalBody, ModalContainer, ModalDialog, ModalFooter, ModalHeader, ModalHeading, ModalRoot, TimeField } from "@heroui/react";
import { parseDate, parseTime } from "@internationalized/date";
import { useState, useTransition, type ReactNode } from "react";
import { useI18n } from "./i18n";

export function DayCalendar({ label, value, onChange, min, marked }: { label: string; value?: string; onChange: (day: string) => void; min?: string; marked?: (day: string) => boolean }) {
  return (
    <Calendar aria-label={label} className="mx-auto" firstDayOfWeek="sun" minValue={min ? parseDate(min) : undefined} value={value ? parseDate(value) : null} onChange={(d) => onChange(d.toString())}>
      <Calendar.Header>
        <Calendar.Heading />
        <Calendar.NavButton slot="previous" />
        <Calendar.NavButton slot="next" />
      </Calendar.Header>
      <Calendar.Grid>
        <Calendar.GridHeader>{(day) => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}</Calendar.GridHeader>
        <Calendar.GridBody>
          {(date) => (
            <Calendar.Cell date={date}>
              {({ formattedDate }) => (
                <>
                  {formattedDate}
                  {marked?.(date.toString()) && <Calendar.CellIndicator />}
                </>
              )}
            </Calendar.Cell>
          )}
        </Calendar.GridBody>
      </Calendar.Grid>
    </Calendar>
  );
}

export function TimeInput({ label, name, defaultValue, onChange }: { label: string; name: string; defaultValue: string; onChange?: () => void }) {
  return (
    <TimeField name={name} hourCycle={24} shouldForceLeadingZeros isRequired defaultValue={parseTime(defaultValue)} onChange={onChange} className="flex w-32 flex-col gap-1.5">
      <Label>{label}</Label>
      <TimeField.Group fullWidth>
        <TimeField.Input className="justify-center">{(segment) => <TimeField.Segment segment={segment} />}</TimeField.Input>
      </TimeField.Group>
    </TimeField>
  );
}

export function Conflicts({ list }: { list: string[] }) {
  const { t } = useI18n();
  if (!list.length) return null;
  return (
    <div role="alert" className="rounded-lg bg-danger/12 p-3 text-sm text-danger">
      <p className="font-semibold">{t("conflictsTitle")}</p>
      <ul className="mt-1 list-disc pl-5">{list.map((c) => <li key={c}>{c}</li>)}</ul>
    </div>
  );
}

type Props = { title: string; trigger: ReactNode; action: (form: FormData) => Promise<string[]>; children?: ReactNode; day?: string; time?: string; onDone?: () => void; variant?: ButtonProps["variant"] };

// Picks a day and time. When the action returns conflicts, nothing was saved and the same choice must be confirmed again.
export function WhenModal({ title, trigger, action, children, day: initialDay, time = "19:00", onDone, variant }: Props) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [day, setDay] = useState(initialDay);
  const [conflicts, setConflicts] = useState<string[]>([]);
  const [checked, setChecked] = useState("");
  const [pending, start] = useTransition();

  const submit = (form: FormData) =>
    start(async () => {
      form.set("at", `${day}T${String(form.get("time")).slice(0, 5)}`);
      const choice = JSON.stringify([...form]);
      if (conflicts.length && choice === checked) form.set("force", "1");
      const found = await action(form);
      setChecked(choice);
      setConflicts(found);
      if (found.length) return;
      setOpen(false);
      onDone?.();
    });

  return (
    <ModalRoot isOpen={open} onOpenChange={(o) => { setOpen(o); setDay(initialDay); setConflicts([]); }}>
      <Button size="sm" variant={variant}>{trigger}</Button>
      <ModalBackdrop>
        <ModalContainer>
          <ModalDialog>
              <form onSubmit={(e) => { e.preventDefault(); submit(new FormData(e.currentTarget)); }} className="flex min-h-0 flex-col">
                <ModalHeader><ModalHeading>{title}</ModalHeading></ModalHeader>
                <ModalBody className="flex flex-col gap-4 py-2">
                  {children}
                  <DayCalendar label={t("day")} value={day} onChange={(d) => { setDay(d); setConflicts([]); }} />
                  <div className="mx-auto"><TimeInput label={t("time")} name="time" defaultValue={time} onChange={() => setConflicts([])} /></div>
                  <Conflicts list={conflicts} />
                </ModalBody>
                <ModalFooter>
                  <Button slot="close" variant="tertiary">{t("cancel")}</Button>
                  <Button type="submit" isDisabled={!day} isPending={pending} variant={conflicts.length ? "danger-soft" : "primary"}>{conflicts.length ? t("confirmAnyway") : t("confirm")}</Button>
                </ModalFooter>
              </form>
          </ModalDialog>
        </ModalContainer>
      </ModalBackdrop>
    </ModalRoot>
  );
}
