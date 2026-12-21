import { randomUUID } from "node:crypto";

const id = process.env.GOOGLE_CLIENT_ID;
const secret = process.env.GOOGLE_CLIENT_SECRET;
export const googleReady = Boolean(id && secret);

export function consentUrl(redirect: string) {
  const q = new URLSearchParams({
    client_id: id!,
    redirect_uri: redirect,
    response_type: "code",
    scope: "https://www.googleapis.com/auth/calendar.events",
    access_type: "offline",
    prompt: "consent",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

async function token(body: Record<string, string>) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ client_id: id!, client_secret: secret!, ...body }),
  });
  return res.json();
}

export const exchangeCode = async (code: string, redirect: string) =>
  (await token({ code, redirect_uri: redirect, grant_type: "authorization_code" })).refresh_token as string;

async function calendar(refreshToken: string, path: string, method: string, body: object) {
  const { access_token } = await token({ refresh_token: refreshToken, grant_type: "refresh_token" });
  const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events${path}`, {
    method,
    headers: { Authorization: `Bearer ${access_token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return res.json().catch(() => ({}));
}

const times = (start: Date, minutes: number) => ({
  start: { dateTime: start.toISOString() },
  end: { dateTime: new Date(start.getTime() + minutes * 60000).toISOString() },
});

export async function createMeet(refreshToken: string, summary: string, start: Date, minutes: number) {
  const event = await calendar(refreshToken, "?conferenceDataVersion=1", "POST", {
    summary,
    ...times(start, minutes),
    conferenceData: { createRequest: { requestId: randomUUID(), conferenceSolutionKey: { type: "hangoutsMeet" } } },
  });
  return { meetLink: event.hangoutLink as string | undefined, googleEventId: event.id as string | undefined };
}

export const moveEvent = (refreshToken: string, eventId: string, start: Date, minutes: number) =>
  calendar(refreshToken, `/${eventId}`, "PATCH", times(start, minutes));

export const deleteEvent = (refreshToken: string, eventId: string) => calendar(refreshToken, `/${eventId}`, "DELETE", {});
