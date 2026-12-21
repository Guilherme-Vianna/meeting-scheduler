"use client";

import { FieldError, Input, Label, ListBox, Select, TextField } from "@heroui/react";
import { AR, AU, BR, CH, CL, CO, DE, ES, FR, GB, IE, IT, JP, MX, NL, PE, PT, PY, US, UY } from "country-flag-icons/react/3x2";
import { useState } from "react";
import { useI18n } from "./i18n";
import { Field } from "./ui";

const countries = [
  { code: "55", region: "BR", Flag: BR },
  { code: "1", region: "US", Flag: US },
  { code: "351", region: "PT", Flag: PT },
  { code: "54", region: "AR", Flag: AR },
  { code: "61", region: "AU", Flag: AU },
  { code: "56", region: "CL", Flag: CL },
  { code: "57", region: "CO", Flag: CO },
  { code: "33", region: "FR", Flag: FR },
  { code: "49", region: "DE", Flag: DE },
  { code: "353", region: "IE", Flag: IE },
  { code: "39", region: "IT", Flag: IT },
  { code: "81", region: "JP", Flag: JP },
  { code: "52", region: "MX", Flag: MX },
  { code: "31", region: "NL", Flag: NL },
  { code: "595", region: "PY", Flag: PY },
  { code: "51", region: "PE", Flag: PE },
  { code: "34", region: "ES", Flag: ES },
  { code: "41", region: "CH", Flag: CH },
  { code: "44", region: "GB", Flag: GB },
  { code: "598", region: "UY", Flag: UY },
];

// Brazilian numbers are shown as (11) 98765-4321, others as plain digits
function mask(code: string, text: string) {
  const d = text.replace(/\D/g, "").slice(0, code === "55" ? 11 : 14);
  if (code !== "55" || d.length < 3) return d;
  const cut = d.length > 10 ? 7 : 6;
  return `(${d.slice(0, 2)}) ${d.slice(2, cut)}${d.length > cut ? `-${d.slice(cut)}` : ""}`;
}

// A number starting with "+" also picks the country
function parse(text: string, current: string) {
  const digits = text.replace(/\D/g, "");
  const code = text.trim().startsWith("+") ? countries.find((c) => digits.startsWith(c.code))?.code : undefined;
  return code ? { code, number: mask(code, digits.slice(code.length)) } : { code: current, number: mask(current, digits) };
}

function PhoneField({ defaultValue = "" }: { defaultValue?: string }) {
  const [{ code, number }, setPhone] = useState(() => parse(defaultValue, "55"));
  const { t, lang } = useI18n();
  const names = new Intl.DisplayNames(lang, { type: "region" });
  const { Flag } = countries.find((c) => c.code === code)!;

  return (
    <div className="flex items-start gap-2">
      <input type="hidden" name="phone" value={number && `+${code} ${number}`} />
      <Select value={code} onChange={(key) => setPhone({ code: String(key), number: mask(String(key), number) })} className="flex w-28 shrink-0 flex-col gap-1.5">
        <Label>{t("country")}</Label>
        <Select.Trigger>
          <Select.Value>{() => <span className="flex items-center gap-2"><Flag className="w-5 rounded-xs" />+{code}</span>}</Select.Value>
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover className="w-60">
          <ListBox>
            {countries.map(({ code, region, Flag }) => (
              <ListBox.Item key={code} id={code} textValue={names.of(region)}>
                <Flag className="w-5 rounded-xs" />
                <span className="flex-1">{names.of(region)}{region === "US" && ` / ${names.of("CA")}`}</span>
                <span className="text-muted">+{code}</span>
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>
      <TextField
        type="tel"
        value={number}
        onChange={(text) => setPhone(parse(text, code))}
        validate={(v) => (v && v.replace(/\D/g, "").length < (code === "55" ? 10 : 6) ? t("phoneShort") : null)}
        className="flex min-w-0 flex-1 flex-col gap-1.5"
      >
        <Label>{t("phone")}</Label>
        <Input placeholder={code === "55" ? "(11) 98765-4321" : t("phoneNumber")} />
        <FieldError />
      </TextField>
    </div>
  );
}

export function StudentFields({ s }: { s?: { id: number; name: string; email: string; phone: string } }) {
  const { t } = useI18n();
  return (
    <>
      {s && <input type="hidden" name="id" value={s.id} />}
      <Field label={t("name")} name="name" defaultValue={s?.name} required />
      <Field label={t("email")} name="email" type="email" defaultValue={s?.email} />
      <PhoneField defaultValue={s?.phone} />
    </>
  );
}
