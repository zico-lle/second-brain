import { expect, test } from "bun:test";
import { isTypingTarget, saveCapture } from "./capture";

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
  expect(await saveCapture("hi", offline)).toEqual({ ok: false, error: "Could not save: Failed to fetch" });
});
