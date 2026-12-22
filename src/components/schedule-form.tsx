"use client";

import { Button, Label, ModalBackdrop, ModalBody, ModalContainer, ModalDialog, ModalFooter, ModalHeader, ModalHeading, NumberField, TimeField, ToggleButton } from "@heroui/react";
import { parseTime } from "@internationalized/date";
import { useState, useTransition } from "react";
import { saveSchedule } from "@/actions/students";
import type { Slot } from "@/server/data/schema";
import { dayName, weekday } from "@/lib/time";
import { useI18n } from "./i18n";
import { Conflicts, DayCalendar } from "./when-modal";

export function ScheduleForm({ id, today, minutes, slots }: { id: number; today: string; minutes: number; slots: Slot[] }) {
  const { t, lang } = useI18n();
  const [days, setDays] = useState(slots.map((s) => s.day));
  const [draft, setDraft] = useState<{ form: FormData; first: boolean }>();
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState(today);
  const [conflicts, setConflicts] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [pending, startSaving] = useTransition();

  const confirm = () =>
    startSaving(async () => {
      const { form, first } = draft!;
      if (first) form.set("startsOn", start);
      if (conflicts.length) form.set("force", "1");
      const found = await saveSchedule(form);
      setConflicts(found);
      setOpen(found.length > 0);
      setSaved(!found.length);
    });

  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setDraft({ form: new FormData(e.currentTarget), first: !slots.length });
          setConflicts([]);
          setSaved(false);
          setOpen(true);
        }}
        className="flex flex-col gap-6"
      >
        <input type="hidden" name="id" value={id} />
        <div className="flex flex-col gap-3">
          <p className="text-sm font-medium">{t("daysAndTimes")}</p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-7">
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="flex flex-col gap-2">
                <ToggleButton isSelected={days.includes(i)} onChange={(on) => setDays(on ? [...days, i] : days.filter((d) => d !== i))} className="w-full px-1">{dayName(i, lang, "long")}</ToggleButton>
                {days.includes(i) && (
                  <TimeField aria-label={t("dayTime", { day: dayName(i, lang, "long") })} name={`time${i}`} hourCycle={24} shouldForceLeadingZeros isRequired defaultValue={parseTime(slots.find((s) => s.day === i)?.time ?? "19:00")}>
                    <TimeField.Group fullWidth>
                      <TimeField.Input className="justify-center px-1">{(segment) => <TimeField.Segment segment={segment} />}</TimeField.Input>
                    </TimeField.Group>
                  </TimeField>
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <NumberField name="minutes" defaultValue={minutes} minValue={5} step={5} isRequired className="flex w-40 flex-col gap-1.5">
            <Label>{t("length")}</Label>
            <NumberField.Group>
              <NumberField.DecrementButton />
              <NumberField.Input className="min-w-0 text-center" />
              <NumberField.IncrementButton />
            </NumberField.Group>
          </NumberField>
          <div className="flex items-center gap-4">
            <p role="status" className="text-sm text-success empty:hidden">{saved && t("scheduleSaved")}</p>
            <Button type="submit" isDisabled={!slots.length && !days.length}>{t("saveSchedule")}</Button>
          </div>
        </div>
      </form>

      <ModalBackdrop isOpen={open} onOpenChange={setOpen}>
        <ModalContainer>
          <ModalDialog>
            <ModalHeader><ModalHeading>{draft?.first ? t("whenStart") : t("changeFuture")}</ModalHeading></ModalHeader>
            <ModalBody className="flex flex-col gap-4 py-2">
              {draft?.first ? (
                <DayCalendar label={t("startDate")} min={today} value={start} onChange={(d) => { setStart(d); setConflicts([]); }} marked={(d) => d >= start && days.includes(weekday(d))} />
              ) : (
                <p>{t("changeFutureText")}</p>
              )}
              <Conflicts list={conflicts} />
            </ModalBody>
            <ModalFooter>
              <Button slot="close" variant="tertiary">{t("cancel")}</Button>
              <Button isPending={pending} variant={conflicts.length ? "danger-soft" : "primary"} onPress={confirm}>{conflicts.length ? t("confirmAnyway") : t("confirm")}</Button>
            </ModalFooter>
          </ModalDialog>
        </ModalContainer>
      </ModalBackdrop>
    </>
  );
}
