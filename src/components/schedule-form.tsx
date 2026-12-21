"use client";

import { Button, Calendar, I18nProvider, Label, ModalBackdrop, ModalBody, ModalContainer, ModalDialog, ModalFooter, ModalHeader, ModalHeading, NumberField, TimeField, ToggleButton } from "@heroui/react";
import { parseDate, parseTime } from "@internationalized/date";
import { useState, useTransition } from "react";
import { saveSchedule } from "@/app/(app)/actions";
import type { Slot } from "@/lib/db";
import { weekday } from "@/lib/time";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function ScheduleForm({ id, today, minutes, slots }: { id: number; today: string; minutes: number; slots: Slot[] }) {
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
    <I18nProvider locale="en-GB">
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
          <p className="text-sm font-medium">Days and times</p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-7">
            {DAYS.map((day, i) => (
              <div key={day} className="flex flex-col gap-2">
                <ToggleButton isSelected={days.includes(i)} onChange={(on) => setDays(on ? [...days, i] : days.filter((d) => d !== i))} className="w-full px-1">{day}</ToggleButton>
                {days.includes(i) && (
                  <TimeField aria-label={`${day} time`} name={`time${i}`} hourCycle={24} shouldForceLeadingZeros isRequired defaultValue={parseTime(slots.find((s) => s.day === i)?.time ?? "19:00")}>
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
            <Label>Length (minutes)</Label>
            <NumberField.Group>
              <NumberField.DecrementButton />
              <NumberField.Input className="min-w-0 text-center" />
              <NumberField.IncrementButton />
            </NumberField.Group>
          </NumberField>
          <div className="flex items-center gap-4">
            <p role="status" className="text-sm text-success empty:hidden">{saved && "Schedule saved."}</p>
            <Button type="submit" isDisabled={!slots.length && !days.length}>Save schedule</Button>
          </div>
        </div>
      </form>

      <ModalBackdrop isOpen={open} onOpenChange={setOpen}>
        <ModalContainer>
          <ModalDialog>
            <ModalHeader><ModalHeading>{draft?.first ? "When do classes start?" : "Change future classes?"}</ModalHeading></ModalHeader>
            <ModalBody className="flex flex-col gap-4 py-2">
              {draft?.first ? (
                <Calendar aria-label="Start date" className="mx-auto" firstDayOfWeek="sun" minValue={parseDate(today)} value={parseDate(start)} onChange={(d) => { setStart(d.toString()); setConflicts([]); }}>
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
                              {date.toString() >= start && days.includes(weekday(date.toString())) && <Calendar.CellIndicator />}
                            </>
                          )}
                        </Calendar.Cell>
                      )}
                    </Calendar.GridBody>
                  </Calendar.Grid>
                </Calendar>
              ) : (
                <p>Saving will change the future classes already booked for this student. Moved, extra and make-up classes stay as they are.</p>
              )}
              {conflicts.length > 0 && (
                <div role="alert" className="rounded-lg bg-danger/12 p-3 text-sm text-danger">
                  <p className="font-semibold">Not saved: conflicts with other students</p>
                  <ul className="mt-1 list-disc pl-5">{conflicts.map((c) => <li key={c}>{c}</li>)}</ul>
                </div>
              )}
            </ModalBody>
            <ModalFooter>
              <Button slot="close" variant="tertiary">Cancel</Button>
              <Button isPending={pending} variant={conflicts.length ? "danger-soft" : "primary"} onPress={confirm}>{conflicts.length ? "Confirm anyway" : "Confirm"}</Button>
            </ModalFooter>
          </ModalDialog>
        </ModalContainer>
      </ModalBackdrop>
    </I18nProvider>
  );
}
