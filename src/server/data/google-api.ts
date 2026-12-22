import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const SCOPE = "https://www.googleapis.com/auth/calendar.events";
const EVENTS = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

type ErrorKey = "meet_denied" | "meet_otherAccount" | "meet_expired" | "meet_noLink" | "meet_failed";
export class MeetError extends Error {
  constructor(public key: ErrorKey) { super(key); }
}

export type Draft = { title: string; start: string; end: string; timeZone?: string; emails: string[] };

// The database alone is not enough to read the tokens: the key comes from the client secret
const key = () => createHash("sha256").update(process.env.GOOGLE_CLIENT_SECRET!).digest();

export function encrypt(text: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
}

export function decrypt(stored: string) {
  const all = Buffer.from(stored, "base64");
  const decipher = createDecipheriv("aes-256-gcm", key(), all.subarray(0, 12), { authTagLength: 16 }).setAuthTag(all.subarray(12, 28));
  return decipher.update(all.subarray(28), undefined, "utf8") + decipher.final("utf8");
}

// "consent" makes Google send a refresh token every time. Without an email, the user picks the account.
export const authUrl = (redirectUri: string, state: string, email: string | null) =>
  `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID!,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: `openid email ${SCOPE}`,
    access_type: "offline",
    state,
    ...(email ? { prompt: "consent", login_hint: email } : { prompt: "consent select_account" }),
  })}`;

const send = (url: string, init: RequestInit) => fetch(url, { ...init, signal: AbortSignal.timeout(15000) }).catch(() => { throw new MeetError("meet_failed"); });

async function tokenRequest(params: Record<string, string>) {
  const res = await send("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ client_id: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, ...params }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new MeetError(body.error === "invalid_grant" ? "meet_expired" : "meet_failed");
  return body;
}

export async function exchangeCode(code: string, redirectUri: string) {
  const r = await tokenRequest({ grant_type: "authorization_code", code, redirect_uri: redirectUri });
  if (!r.scope?.split(" ").includes(SCOPE)) throw new MeetError("meet_denied");
  if (!r.refresh_token || !r.id_token) throw new MeetError("meet_failed");
  const { email } = JSON.parse(Buffer.from(r.id_token.split(".")[1], "base64url").toString());
  return { refreshToken: r.refresh_token as string, email: email as string };
}

export const refreshAccess = async (refreshToken: string) => (await tokenRequest({ grant_type: "refresh_token", refresh_token: refreshToken })).access_token as string;

export const revoke = (token: string) => send("https://oauth2.googleapis.com/revoke", { method: "POST", body: new URLSearchParams({ token }) });

// Google limits how fast one calendar can be changed: it is asked again after 1, 2 and 4 seconds
async function call(accessToken: string, path: string, method = "GET", body?: object, retry = 0): Promise<Response> {
  const res = await send(EVENTS + path, {
    method,
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
  if (res.status === 401) throw new MeetError("meet_expired");
  const gone = method === "DELETE" && (res.status === 404 || res.status === 410);
  if (!res.ok && res.status !== 409 && !gone) {
    const reason = (await res.json().catch(() => null))?.error?.errors?.[0]?.reason;
    console.error("Google Calendar error", method, res.status, reason);
    if (retry === 3 || !(res.status === 429 || res.status >= 500 || /rateLimitExceeded/i.test(reason))) throw new MeetError("meet_failed");
    await new Promise((r) => setTimeout(r, 2 ** retry * 1000 + Math.random() * 1000));
    return call(accessToken, path, method, body, retry + 1);
  }
  return res;
}

const newMeet = (id: string) => ({ createRequest: { requestId: id, conferenceSolutionKey: { type: "hangoutsMeet" } } });

// Trying again with the same id never creates a second event: Google answers 409 and the first one is used,
// updated when the form changed in between. A Meet link already in the event is kept.
export async function createMeeting(accessToken: string, id: string, { title, start, end, timeZone, emails }: Draft, changed = false) {
  const body = {
    summary: title,
    start: { dateTime: start, timeZone },
    end: { dateTime: end, timeZone },
    attendees: emails.map((email) => ({ email })),
  };
  const options = "conferenceDataVersion=1&sendUpdates=all";
  let res = await call(accessToken, `?${options}`, "POST", { id, ...body, conferenceData: newMeet(id) });
  const exists = res.status === 409;
  if (exists) res = await call(accessToken, `/${id}`);
  let event = await res.json();
  if (exists && changed) event = await (await call(accessToken, `/${id}?${options}`, "PATCH", { status: "confirmed", ...body, ...(!event.hangoutLink && { conferenceData: newMeet(id) }) })).json();
  for (let i = 0; !event.hangoutLink && i < 10; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    event = await (await call(accessToken, `/${id}`)).json();
  }
  if (!event.hangoutLink) throw new MeetError("meet_noLink");
  return event.hangoutLink as string;
}

// Creates or updates the event, or deletes it when there is no draft. "confirmed" brings back an event deleted before.
// Returns the Meet link: the one already in the event, or a new one (undefined while Google is still creating it).
// Guests she added in Google stay: only the student's email is replaced (`oldEmail` is the one sent last time).
export async function syncEvent(accessToken: string, id: string, event: Draft | null, oldEmail: string, notify: boolean): Promise<string | undefined> {
  const options = `conferenceDataVersion=1&sendUpdates=${notify ? "all" : "none"}`;
  if (!event) {
    await call(accessToken, `/${id}?${options}`, "DELETE");
    return;
  }
  const body = { status: "confirmed", summary: event.title, start: { dateTime: event.start }, end: { dateTime: event.end } };
  const invited = event.emails.map((email) => ({ email }));
  const res = await call(accessToken, `?${options}`, "POST", { id, ...body, attendees: invited, conferenceData: newMeet(id) });
  if (res.status !== 409) return (await res.json()).hangoutLink;
  const { attendees = [], hangoutLink }: { attendees?: { email: string }[]; hangoutLink?: string } = await (await call(accessToken, `/${id}`)).json();
  const has = (list: string[], email: string) => list.some((e) => e.toLowerCase() === email.toLowerCase());
  const kept = attendees.filter((a) => has(event.emails, a.email) || !has([oldEmail], a.email));
  const patched = await call(accessToken, `/${id}?${options}`, "PATCH", {
    ...body,
    attendees: [...kept, ...invited.filter((i) => !has(kept.map((a) => a.email), i.email))],
    ...(!hangoutLink && { conferenceData: newMeet(id) }),
  });
  return (await patched.json()).hangoutLink;
}
