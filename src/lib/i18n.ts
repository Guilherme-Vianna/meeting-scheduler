import type en from "@/messages/en";

export type Key = keyof typeof en;
export type Messages = Record<Key, string>;
export type Lang = "pt" | "en" | "es";
export const locales: Record<Lang, string> = { pt: "pt-BR", en: "en-GB", es: "es-ES" };

export const translator = (messages: Messages) => (key: Key, vars: Record<string, string | number> = {}) => {
  const [one, many = one] = messages[key].split("|");
  return (vars.n === 1 ? one : many).replace(/{(\w+)}/g, (_, name) => String(vars[name]));
};
