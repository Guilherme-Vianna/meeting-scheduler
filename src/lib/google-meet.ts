const SCOPE = "https://www.googleapis.com/auth/calendar.events";
const EVENTS = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

type TokenResponse = { access_token: string; expires_in: string | number; error?: string };
type OAuth = {
  initTokenClient(config: { client_id: string; scope: string; login_hint?: string; prompt?: string; callback: (r: TokenResponse) => void; error_callback: (e: { type: string }) => void }): { requestAccessToken(): void };
  revoke(accessToken: string): void;
  hasGrantedAllScopes(r: TokenResponse, scope: string): boolean;
};
declare global {
  interface Window { google?: { accounts: { oauth2: OAuth } } }
}

type ErrorKey = "meet_blocked" | "meet_closed" | "meet_denied" | "meet_otherAccount" | "meet_expired" | "meet_noLink" | "meet_failed";
export class MeetError extends Error {
  constructor(public key: ErrorKey) { super(key); }
}

export type Draft = { title: string; start: string; end: string; timeZone?: string; emails: string[] };
export type Meet = { googleEventId: string; meetLink: string };

// Only in memory, and tied to the app user so the next login in this tab can't use it
const none = { value: "", expires: 0, userId: 0, email: "" };
let token = none;
const watchers = new Set<() => void>();
function setToken(next: typeof token) {
  token = next;
  watchers.forEach((w) => w());
}
export function watchToken(watcher: () => void) {
  watchers.add(watcher);
  return () => void watchers.delete(watcher);
}

export const hasToken = (userId: number, email: string | null) => token.userId === userId && token.email === email && token.expires > Date.now();

export function signOut() {
  window.google?.accounts.oauth2.revoke(token.value);
  setToken(none);
}

// Must run directly in the click, or the browser blocks the popup.
// `email` is the Google account in use: another one is refused, unless `change` is set.
export function authorize(userId: number, email: string | null, change = false) {
  if (!change && hasToken(userId, email)) return Promise.resolve({ accessToken: token.value, email: token.email });
  return new Promise<TokenResponse>((resolve, reject) => {
    const { oauth2 } = window.google!.accounts;
    oauth2.initTokenClient({
      client_id: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID!,
      scope: `${SCOPE} email`,
      ...(email && !change ? { login_hint: email } : { prompt: "select_account" }),
      callback: (r) => {
        if (r.error && r.error !== "access_denied") return reject(new MeetError("meet_failed"));
        if (r.error || !oauth2.hasGrantedAllScopes(r, SCOPE)) return reject(new MeetError("meet_denied"));
        resolve(r);
      },
      error_callback: ({ type }) => reject(new MeetError(type === "popup_failed_to_open" ? "meet_blocked" : type === "popup_closed" ? "meet_closed" : "meet_failed")),
    }).requestAccessToken();
  }).then(async (r) => {
    const res = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", { headers: { Authorization: `Bearer ${r.access_token}` } }).catch(() => null);
    const info = res?.ok && (await res.json());
    if (!info?.email) throw new MeetError("meet_failed");
    if (email && !change && info.email !== email) throw new MeetError("meet_otherAccount");
    setToken({ value: r.access_token, expires: Date.now() + (Number(r.expires_in) - 60) * 1000, userId, email: info.email });
    return { accessToken: r.access_token, email: info.email as string };
  });
}

async function call(accessToken: string, path: string, method = "GET", body?: object) {
  const res = await fetch(EVENTS + path, {
    method,
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  }).catch(() => { throw new MeetError("meet_failed"); });
  if (res.status === 401) {
    setToken(none);
    throw new MeetError("meet_expired");
  }
  const gone = method === "DELETE" && (res.status === 404 || res.status === 410);
  if (!res.ok && res.status !== 409 && !gone) throw new MeetError("meet_failed");
  return res;
}

// Trying again with the same id never creates a second event: Google answers 409 and the first one is used,
// updated when the form changed in between.
export async function createMeeting(accessToken: string, id: string, { title, start, end, timeZone, emails }: Draft, changed = false): Promise<Meet> {
  const body = {
    summary: title,
    start: { dateTime: start, timeZone },
    end: { dateTime: end, timeZone },
    attendees: emails.map((email) => ({ email })),
    conferenceData: { createRequest: { requestId: id, conferenceSolutionKey: { type: "hangoutsMeet" } } },
  };
  const options = "conferenceDataVersion=1&sendUpdates=all";
  let res = await call(accessToken, `?${options}`, "POST", { id, ...body });
  if (res.status === 409) res = changed ? await call(accessToken, `/${id}?${options}`, "PATCH", { status: "confirmed", ...body }) : await call(accessToken, `/${id}`);
  let event = await res.json();
  for (let i = 0; !event.hangoutLink && i < 10; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    event = await (await call(accessToken, `/${id}`)).json();
  }
  if (!event.hangoutLink) throw new MeetError("meet_noLink");
  return { googleEventId: id, meetLink: event.hangoutLink };
}

// Creates or updates the event, or deletes it when there is no draft. "confirmed" brings back an event deleted before.
// Guests she added in Google stay: only the student's email is replaced (`oldEmail` is the one sent last time).
export async function syncEvent(accessToken: string, id: string, event: Draft | null, oldEmail: string, notify: boolean) {
  const options = `sendUpdates=${notify ? "all" : "none"}`;
  if (!event) return void (await call(accessToken, `/${id}?${options}`, "DELETE"));
  const body = { status: "confirmed", summary: event.title, start: { dateTime: event.start }, end: { dateTime: event.end } };
  const invited = event.emails.map((email) => ({ email }));
  const res = await call(accessToken, `?${options}`, "POST", { id, ...body, attendees: invited });
  if (res.status !== 409) return;
  const { attendees = [] }: { attendees?: { email: string }[] } = await (await call(accessToken, `/${id}`)).json();
  const has = (list: string[], email: string) => list.some((e) => e.toLowerCase() === email.toLowerCase());
  const kept = attendees.filter((a) => has(event.emails, a.email) || !has([oldEmail], a.email));
  await call(accessToken, `/${id}?${options}`, "PATCH", { ...body, attendees: [...kept, ...invited.filter((i) => !has(kept.map((a) => a.email), i.email))] });
}
