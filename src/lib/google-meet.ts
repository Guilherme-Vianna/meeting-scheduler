const SCOPE = "https://www.googleapis.com/auth/calendar.events";
const EVENTS = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

type TokenResponse = { access_token: string; expires_in: string | number; error?: string };
type OAuth = {
  initTokenClient(config: { client_id: string; scope: string; callback: (r: TokenResponse) => void; error_callback: (e: { type: string }) => void }): { requestAccessToken(): void };
  hasGrantedAllScopes(r: TokenResponse, scope: string): boolean;
};
declare global {
  interface Window { google?: { accounts: { oauth2: OAuth } } }
}

type ErrorKey = "meet_blocked" | "meet_closed" | "meet_denied" | "meet_expired" | "meet_noLink" | "meet_failed";
export class MeetError extends Error {
  constructor(public key: ErrorKey) { super(key); }
}

export type Draft = { title: string; start: string; end: string; timeZone?: string; emails: string[] };
export type Meet = { googleEventId: string; meetLink: string };

// Only in memory, and tied to the app user so the next login in this tab can't use it
let token = { value: "", expires: 0, userId: 0 };

// Must run directly in the click, or the browser blocks the popup.
export function authorize(userId: number) {
  if (token.userId === userId && token.expires > Date.now()) return Promise.resolve(token.value);
  return new Promise<string>((resolve, reject) => {
    const { oauth2 } = window.google!.accounts;
    oauth2.initTokenClient({
      client_id: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID!,
      scope: SCOPE,
      callback: (r) => {
        if (r.error && r.error !== "access_denied") return reject(new MeetError("meet_failed"));
        if (r.error || !oauth2.hasGrantedAllScopes(r, SCOPE)) return reject(new MeetError("meet_denied"));
        token = { value: r.access_token, expires: Date.now() + (Number(r.expires_in) - 60) * 1000, userId };
        resolve(r.access_token);
      },
      error_callback: ({ type }) => reject(new MeetError(type === "popup_failed_to_open" ? "meet_blocked" : type === "popup_closed" ? "meet_closed" : "meet_failed")),
    }).requestAccessToken();
  });
}

async function call(accessToken: string, path: string, method = "GET", body?: object) {
  const res = await fetch(EVENTS + path, {
    method,
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  }).catch(() => { throw new MeetError("meet_failed"); });
  if (res.status === 401) {
    token = { value: "", expires: 0, userId: 0 };
    throw new MeetError("meet_expired");
  }
  if (!res.ok && res.status !== 409) throw new MeetError("meet_failed");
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
  if (res.status === 409) res = changed ? await call(accessToken, `/${id}?${options}`, "PATCH", body) : await call(accessToken, `/${id}`);
  let event = await res.json();
  for (let i = 0; !event.hangoutLink && i < 10; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    event = await (await call(accessToken, `/${id}`)).json();
  }
  if (!event.hangoutLink) throw new MeetError("meet_noLink");
  return { googleEventId: id, meetLink: event.hangoutLink };
}
