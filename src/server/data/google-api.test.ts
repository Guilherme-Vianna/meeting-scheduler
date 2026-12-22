import { afterEach, beforeEach, expect, test, vi } from "vitest";
import * as lib from "./google-api";

const draft = { title: "Aula", start: "2026-12-23T14:00:00", end: "2026-12-23T15:00:00", timeZone: "America/Sao_Paulo", emails: ["aluno@exemplo.com"] };
const link = "https://meet.google.com/abc-defg-hij";
const reply = (status: number, body: object = {}) => new Response(JSON.stringify(body), { status });
const fetchMock = vi.fn<typeof fetch>();
const calls = () => fetchMock.mock.calls.map(([url, init]) => `${init!.method} ${String(url).split("/events")[1]}`);
const options = "?conferenceDataVersion=1&sendUpdates=all";
const scope = "openid https://www.googleapis.com/auth/calendar.events";
const id_token = `x.${Buffer.from(JSON.stringify({ email: "prof@exemplo.com" })).toString("base64url")}.x`;

beforeEach(() => {
  vi.useFakeTimers();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret");
  vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "client");
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

test("a stored token is only readable with the client secret", () => {
  const stored = lib.encrypt("token");
  expect(stored).not.toBe(lib.encrypt("token"));
  expect(lib.decrypt(stored)).toBe("token");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "another");
  expect(() => lib.decrypt(stored)).toThrow();
});

test("always asks for a refresh token, and for the account in use", () => {
  const params = (email: string | null) => Object.fromEntries(new URL(lib.authUrl("http://x/api/google", "st", email)).searchParams);
  expect(params("prof@exemplo.com")).toMatchObject({ access_type: "offline", prompt: "consent", login_hint: "prof@exemplo.com", state: "st" });
  expect(params(null)).toMatchObject({ prompt: "consent select_account" });
});

test("exchanges the code, and refuses a login without the calendar permission", async () => {
  fetchMock.mockResolvedValueOnce(reply(200, { refresh_token: "r", scope, id_token })).mockResolvedValueOnce(reply(200, { refresh_token: "r", scope: "openid", id_token }));
  expect(await lib.exchangeCode("c", "http://x")).toEqual({ refreshToken: "r", email: "prof@exemplo.com" });
  await expect(lib.exchangeCode("c", "http://x")).rejects.toMatchObject({ key: "meet_denied" });
});

test("tells a revoked access from a temporary failure", async () => {
  fetchMock.mockResolvedValueOnce(reply(400, { error: "invalid_grant" })).mockResolvedValueOnce(reply(503));
  await expect(lib.refreshAccess("r")).rejects.toMatchObject({ key: "meet_expired" });
  await expect(lib.refreshAccess("r")).rejects.toMatchObject({ key: "meet_failed" });
});

test("creates the event with Meet and invitations", async () => {
  fetchMock.mockResolvedValueOnce(reply(200, { hangoutLink: link }));
  expect(await lib.createMeeting("tok", "id1", draft)).toBe(link);
  expect(calls()).toEqual([`POST ${options}`]);
  const init = fetchMock.mock.calls[0][1]!;
  expect(init.headers).toMatchObject({ Authorization: "Bearer tok" });
  expect(JSON.parse(String(init.body))).toEqual({
    id: "id1",
    summary: "Aula",
    start: { dateTime: draft.start, timeZone: draft.timeZone },
    end: { dateTime: draft.end, timeZone: draft.timeZone },
    attendees: [{ email: "aluno@exemplo.com" }],
    conferenceData: { createRequest: { requestId: "id1", conferenceSolutionKey: { type: "hangoutsMeet" } } },
  });
});

test("waits for a pending conference, up to a limit", async () => {
  fetchMock.mockResolvedValueOnce(reply(200)).mockResolvedValueOnce(reply(200)).mockResolvedValueOnce(reply(200, { hangoutLink: link }));
  const ok = lib.createMeeting("tok", "id1", draft);
  await vi.runAllTimersAsync();
  expect(await ok).toBe(link);
  expect(calls()).toEqual([`POST ${options}`, "GET /id1", "GET /id1"]);

  fetchMock.mockReset().mockImplementation(async () => reply(200));
  const never = expect(lib.createMeeting("tok", "id2", draft)).rejects.toMatchObject({ key: "meet_noLink" });
  await vi.runAllTimersAsync();
  await never;
  expect(fetchMock).toHaveBeenCalledTimes(11);
});

test("API and network failures", async () => {
  fetchMock.mockResolvedValueOnce(reply(403, { error: { errors: [{ reason: "quotaExceeded" }] } })).mockRejectedValueOnce(new TypeError("offline"));
  await expect(lib.createMeeting("tok", "id1", draft)).rejects.toMatchObject({ key: "meet_failed" });
  await expect(lib.createMeeting("tok", "id1", draft)).rejects.toMatchObject({ key: "meet_failed" });
});

test("waits and tries again when Google asks to slow down, up to a limit", async () => {
  const slow = () => reply(403, { error: { errors: [{ reason: "rateLimitExceeded" }] } });
  fetchMock.mockResolvedValueOnce(slow()).mockResolvedValueOnce(reply(503)).mockResolvedValueOnce(reply(200, { hangoutLink: link }));
  const ok = lib.syncEvent("tok", "id1", draft, "", true);
  await vi.runAllTimersAsync();
  expect(await ok).toBe(link);
  expect(fetchMock).toHaveBeenCalledTimes(3);

  fetchMock.mockReset().mockImplementation(async () => slow());
  const never = expect(lib.syncEvent("tok", "id1", draft, "", true)).rejects.toMatchObject({ key: "meet_failed" });
  await vi.runAllTimersAsync();
  await never;
  expect(fetchMock).toHaveBeenCalledTimes(4);
});

test("trying again uses the event that already exists, updated if the form changed", async () => {
  fetchMock.mockResolvedValueOnce(reply(409)).mockResolvedValueOnce(reply(200, { hangoutLink: link }));
  expect(await lib.createMeeting("tok", "id1", draft)).toBe(link);
  expect(calls()).toEqual([`POST ${options}`, "GET /id1"]);

  fetchMock.mockReset().mockResolvedValueOnce(reply(409)).mockImplementation(async () => reply(200, { hangoutLink: link }));
  expect(await lib.createMeeting("tok", "id1", draft, true)).toBe(link);
  expect(calls()).toEqual([`POST ${options}`, "GET /id1", `PATCH /id1${options}`]);
  expect(JSON.parse(String(fetchMock.mock.calls[2][1]!.body))).not.toHaveProperty("conferenceData");
});

test("sync creates, updates and deletes the event", async () => {
  fetchMock.mockResolvedValueOnce(reply(200, { hangoutLink: link }));
  expect(await lib.syncEvent("tok", "id1", draft, "", true)).toBe(link);
  expect(calls()).toEqual([`POST ${options}`]);
  expect(JSON.parse(String(fetchMock.mock.calls[0][1]!.body)).conferenceData.createRequest.requestId).toBe("id1");
  expect(JSON.parse(String(fetchMock.mock.calls[0][1]!.body)).attendees).toEqual([{ email: "aluno@exemplo.com" }]);

  const quiet = options.replace("all", "none");
  const guests = [{ email: "antigo@exemplo.com" }, { email: "mae@exemplo.com", responseStatus: "accepted" }];
  fetchMock.mockReset().mockResolvedValueOnce(reply(409)).mockResolvedValueOnce(reply(200, { attendees: guests })).mockResolvedValueOnce(reply(200));
  await lib.syncEvent("tok", "id1", draft, "Antigo@exemplo.com", false);
  expect(calls()).toEqual([`POST ${quiet}`, "GET /id1", `PATCH /id1${quiet}`]);
  expect(JSON.parse(String(fetchMock.mock.calls[2][1]!.body))).toMatchObject({ status: "confirmed", summary: "Aula", attendees: [guests[1], { email: "aluno@exemplo.com" }], conferenceData: {} });

  fetchMock.mockReset().mockResolvedValueOnce(reply(409)).mockImplementation(async () => reply(200, { hangoutLink: link }));
  expect(await lib.syncEvent("tok", "id1", draft, "", false)).toBe(link);
  expect(JSON.parse(String(fetchMock.mock.calls[2][1]!.body))).not.toHaveProperty("conferenceData");

  fetchMock.mockReset().mockResolvedValueOnce(reply(410)).mockResolvedValueOnce(reply(400));
  await lib.syncEvent("tok", "id1", null, "", true);
  expect(calls()).toEqual([`DELETE /id1${options}`]);
  await expect(lib.syncEvent("tok", "id1", null, "", true)).rejects.toMatchObject({ key: "meet_failed" });
});
