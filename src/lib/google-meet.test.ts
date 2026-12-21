import { afterEach, beforeEach, expect, test, vi } from "vitest";

const draft = { title: "Aula", start: "2026-12-23T14:00:00", end: "2026-12-23T15:00:00", timeZone: "America/Sao_Paulo", emails: ["aluno@exemplo.com"] };
const link = "https://meet.google.com/abc-defg-hij";
const reply = (status: number, body: object = {}) => new Response(JSON.stringify(body), { status });
const popup = vi.fn();
const revoke = vi.fn();
const me = "prof@exemplo.com";
const account = (email = me) => fetchMock.mockResolvedValueOnce(reply(200, { email }));
const fetchMock = vi.fn<typeof fetch>();
const calls = () => fetchMock.mock.calls.map(([url, init]) => `${init!.method} ${String(url).split("/events")[1]}`);
const options = "?conferenceDataVersion=1&sendUpdates=all";

type Config = { callback: (r: object) => void; error_callback: (e: object) => void };
function google(answer: (c: Config) => void, granted = true) {
  popup.mockReset();
  vi.stubGlobal("window", { google: { accounts: { oauth2: { initTokenClient: (c: Config) => ({ requestAccessToken: () => { popup(c); answer(c); } }), revoke, hasGrantedAllScopes: () => granted } } } });
}
const allow = (c: Config) => c.callback({ access_token: "tok", expires_in: "3600" });

let lib: typeof import("./google-meet");
beforeEach(async () => {
  vi.resetModules();
  vi.useFakeTimers();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  lib = await import("./google-meet");
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

test("opens the popup in the click itself and reuses the token until it expires", async () => {
  google(allow);
  account();
  const first = lib.authorize(1, null);
  expect(popup).toHaveBeenCalledTimes(1);
  expect(popup.mock.calls[0][0]).toMatchObject({ prompt: "select_account" });
  expect(await first).toEqual({ accessToken: "tok", email: me });
  await lib.authorize(1, me);
  expect(popup).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(3600_000);
  account();
  await lib.authorize(1, me);
  expect(popup).toHaveBeenCalledTimes(2);
  expect(popup.mock.calls[1][0]).toMatchObject({ login_hint: me });
});

test("another app user never gets the previous user's token", async () => {
  google(allow);
  account();
  await lib.authorize(1, me);
  account();
  await lib.authorize(2, me);
  expect(popup).toHaveBeenCalledTimes(2);
});

test("another Google account is refused, unless changing it", async () => {
  google(allow);
  account("outra@exemplo.com");
  await expect(lib.authorize(1, me)).rejects.toMatchObject({ key: "meet_otherAccount" });
  expect(lib.hasToken(1, "outra@exemplo.com")).toBe(false);
  account("outra@exemplo.com");
  expect((await lib.authorize(1, me, true)).email).toBe("outra@exemplo.com");
  lib.signOut();
  expect(revoke).toHaveBeenCalledWith("tok");
  expect(lib.hasToken(1, "outra@exemplo.com")).toBe(false);
});

test.each([
  ["meet_blocked", (c: Config) => c.error_callback({ type: "popup_failed_to_open" }), true],
  ["meet_closed", (c: Config) => c.error_callback({ type: "popup_closed" }), true],
  ["meet_denied", (c: Config) => c.callback({ error: "access_denied" }), true],
  ["meet_denied", allow, false],
  ["meet_failed", (c: Config) => c.callback({ error: "server_error" }), true],
])("authorization error: %s", async (key, answer, granted) => {
  google(answer, granted);
  await expect(lib.authorize(1, me)).rejects.toMatchObject({ key });
});

test("creates the event with Meet and invitations", async () => {
  fetchMock.mockResolvedValueOnce(reply(200, { hangoutLink: link }));
  expect(await lib.createMeeting("tok", "id1", draft)).toEqual({ googleEventId: "id1", meetLink: link });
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
  expect((await ok).meetLink).toBe(link);
  expect(calls()).toEqual([`POST ${options}`, "GET /id1", "GET /id1"]);

  fetchMock.mockReset().mockImplementation(async () => reply(200));
  const never = expect(lib.createMeeting("tok", "id2", draft)).rejects.toMatchObject({ key: "meet_noLink" });
  await vi.runAllTimersAsync();
  await never;
  expect(fetchMock).toHaveBeenCalledTimes(11);
});

test("401 forgets the token, so the next click authorizes again", async () => {
  google(allow);
  account();
  await lib.authorize(1, me);
  fetchMock.mockResolvedValueOnce(reply(401));
  await expect(lib.createMeeting("tok", "id1", draft)).rejects.toMatchObject({ key: "meet_expired" });
  account();
  await lib.authorize(1, me);
  expect(popup).toHaveBeenCalledTimes(2);
});

test("API and network failures", async () => {
  fetchMock.mockResolvedValueOnce(reply(500)).mockRejectedValueOnce(new TypeError("offline"));
  await expect(lib.createMeeting("tok", "id1", draft)).rejects.toMatchObject({ key: "meet_failed" });
  await expect(lib.createMeeting("tok", "id1", draft)).rejects.toMatchObject({ key: "meet_failed" });
});

test("trying again uses the event that already exists, updated if the form changed", async () => {
  fetchMock.mockResolvedValueOnce(reply(409)).mockResolvedValueOnce(reply(200, { hangoutLink: link }));
  expect((await lib.createMeeting("tok", "id1", draft)).meetLink).toBe(link);
  expect(calls()).toEqual([`POST ${options}`, "GET /id1"]);

  fetchMock.mockReset().mockResolvedValueOnce(reply(409)).mockResolvedValueOnce(reply(200, { hangoutLink: link }));
  await lib.createMeeting("tok", "id1", draft, true);
  expect(calls()).toEqual([`POST ${options}`, `PATCH /id1${options}`]);
});

test("sync creates, updates and deletes the event", async () => {
  fetchMock.mockResolvedValueOnce(reply(200));
  await lib.syncEvent("tok", "id1", draft, "", true);
  expect(calls()).toEqual(["POST ?sendUpdates=all"]);
  expect(JSON.parse(String(fetchMock.mock.calls[0][1]!.body)).attendees).toEqual([{ email: "aluno@exemplo.com" }]);

  const guests = [{ email: "antigo@exemplo.com" }, { email: "mae@exemplo.com", responseStatus: "accepted" }];
  fetchMock.mockReset().mockResolvedValueOnce(reply(409)).mockResolvedValueOnce(reply(200, { attendees: guests })).mockResolvedValueOnce(reply(200));
  await lib.syncEvent("tok", "id1", draft, "Antigo@exemplo.com", false);
  expect(calls()).toEqual(["POST ?sendUpdates=none", "GET /id1", "PATCH /id1?sendUpdates=none"]);
  expect(JSON.parse(String(fetchMock.mock.calls[2][1]!.body))).toMatchObject({ status: "confirmed", summary: "Aula", attendees: [guests[1], { email: "aluno@exemplo.com" }] });

  fetchMock.mockReset().mockResolvedValueOnce(reply(410)).mockResolvedValueOnce(reply(500));
  await lib.syncEvent("tok", "id1", null, "", true);
  expect(calls()).toEqual(["DELETE /id1?sendUpdates=all"]);
  await expect(lib.syncEvent("tok", "id1", null, "", true)).rejects.toMatchObject({ key: "meet_failed" });
});
