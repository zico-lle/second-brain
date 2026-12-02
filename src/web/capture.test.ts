import { expect, test } from "bun:test";
import { afterSave, isTypingTarget, saveCapture } from "./capture";

test("the capture key is ignored while a text field has focus", () => {
  expect(isTypingTarget(null)).toBe(false);
  expect(isTypingTarget({ tagName: "BODY" })).toBe(false);
  expect(isTypingTarget({ tagName: "BUTTON" })).toBe(false);
  expect(isTypingTarget({ tagName: "INPUT" })).toBe(true);
  expect(isTypingTarget({ tagName: "TEXTAREA" })).toBe(true);
  expect(isTypingTarget({ tagName: "SELECT" })).toBe(true);
  expect(isTypingTarget({ tagName: "DIV", isContentEditable: true })).toBe(true);
});

const respond = (status: number, body: unknown) => (async () => Response.json(body, { status })) as unknown as typeof fetch;

test("a saved capture returns the note from the server", async () => {
  const note = { date: "2026-12-02", markdown: "# 2026-12-02\n\n- 09:05 hi\n" };
  expect(await saveCapture("hi", respond(200, note))).toEqual({ ok: true, note });
});

test("a server error comes back as the server's message", async () => {
  expect(await saveCapture("hi", respond(500, { error: "Could not save: disk full" }))).toEqual({
    ok: false,
    error: "Could not save: disk full",
  });
});

test("a network failure comes back as an error", async () => {
  const offline = (async () => {
    throw new TypeError("Failed to fetch");
  }) as unknown as typeof fetch;
  const result = await saveCapture("hi", offline);
  expect(result.ok).toBe(false);
  expect(!result.ok && result.error).toMatch(/./);
});

const note = { date: "2026-12-02", markdown: "# 2026-12-02\n\n- 09:05 hi\n" };

test("a failed save shows the error and keeps the typed text", () => {
  const before = { note, text: "my thought", error: null };
  expect(afterSave(before, { ok: false, error: "Could not save: disk full" })).toEqual({
    note,
    text: "my thought",
    error: "Could not save: disk full",
  });
});

test("a saved capture shows the server's note and empties the box", () => {
  const saved = { date: "2026-12-02", markdown: note.markdown + "- 09:06 my thought\n" };
  const before = { note, text: "my thought", error: "earlier failure" };
  expect(afterSave(before, { ok: true, note: saved })).toEqual({ note: saved, text: "", error: null });
});
