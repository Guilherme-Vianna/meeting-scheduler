"use client";

import {
  Button,
  type ButtonProps,
  Input,
  Label,
  ListBox,
  ModalBackdrop,
  ModalBody,
  ModalContainer,
  ModalDialog,
  ModalFooter,
  ModalHeader,
  ModalHeading,
  ModalRoot,
  Select,
  TextArea,
  TextField,
} from "@heroui/react";
import { useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { useI18n } from "./i18n";

type FieldProps = { label: string; name: string; type?: string; defaultValue?: string; required?: boolean; multiline?: boolean; placeholder?: string };

export function Field({ label, required, multiline, placeholder, ...props }: FieldProps) {
  return (
    <TextField {...props} isRequired={required} className="flex flex-col gap-1.5">
      <Label>{label}</Label>
      {multiline ? <TextArea rows={4} placeholder={placeholder} /> : <Input placeholder={placeholder} />}
    </TextField>
  );
}

export function Choice({ label, name, options, defaultValue }: { label: string; name: string; options: [number, string][]; defaultValue?: number | null }) {
  const { t } = useI18n();
  return (
    <Select name={name} defaultValue={defaultValue ?? undefined} placeholder={t("choose")} isRequired className="flex flex-col gap-1.5">
      <Label>{label}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {options.map(([id, text]) => (
            <ListBox.Item key={id} id={id} textValue={text}>{text}</ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

export function Submit({ children, ...props }: ButtonProps) {
  const { pending } = useFormStatus();
  return <Button type="submit" isPending={pending} {...props}>{children}</Button>;
}

type ModalProps = { title: string; trigger: ReactNode; action: (form: FormData) => Promise<void>; children: ReactNode; variant?: ButtonProps["variant"]; size?: ButtonProps["size"] };

export function FormModal({ title, trigger, action, children, variant, size }: ModalProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <ModalRoot isOpen={open} onOpenChange={setOpen}>
      <Button variant={variant} size={size}>{trigger}</Button>
      <ModalBackdrop>
        <ModalContainer>
          <ModalDialog>
            <form action={async (form) => { await action(form); setOpen(false); }} className="flex min-h-0 flex-col">
              <ModalHeader><ModalHeading>{title}</ModalHeading></ModalHeader>
              <ModalBody className="flex flex-col gap-4 py-2">{children}</ModalBody>
              <ModalFooter>
                <Button slot="close" variant="tertiary">{t("cancel")}</Button>
                <Submit>{t("save")}</Submit>
              </ModalFooter>
            </form>
          </ModalDialog>
        </ModalContainer>
      </ModalBackdrop>
    </ModalRoot>
  );
}
