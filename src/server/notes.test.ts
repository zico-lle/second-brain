import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { appendCapture, cleanCapture, localDate, localTime, readDailyNote } from "./notes";

let notesDir: string;
let root: string;
const at = new Date(2026, 11, 2, 9, 5); // local time

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "notes-test-"));
  notesDir = join(root, "notes");
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

test("dates and times are local, zero-padded", () => {
  // UTC+14, so the local day and hour differ from UTC whatever zone the tests run in.
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone; // bun test runs in UTC without setting TZ
  process.env.TZ = "Pacific/Kiritimati";
  try {
    const morning = new Date(2026, 11, 2, 9, 5); // 2026-12-01T19:05Z
    expect(localDate(morning)).toBe("2026-12-02");
    expect(localTime(morning)).toBe("09:05");
  } finally {
    process.env.TZ = zone;
  }
});

test("a capture is one trimmed line", () => {
  expect(cleanCapture("  a\nb ")).toBe("a b");
  expect(cleanCapture("a \r\n  b")).toBe("a b");
  expect(cleanCapture(" \n\t ")).toBe("");
});

test("the first capture creates the daily note and later ones append", () => {
  expect(readDailyNote(notesDir, "2026-12-02")).toBe("");
  appendCapture(notesDir, "first", at);
  const { date, markdown } = appendCapture(notesDir, "second", new Date(2026, 11, 2, 14, 30));
  expect(date).toBe("2026-12-02");
  const expected = "# 2026-12-02\n\n- 09:05 first\n- 14:30 second\n";
  expect(markdown).toBe(expected);
  expect(readFileSync(join(notesDir, "2026-12-02.md"), "utf8")).toBe(expected);
});

test("a hand-edited note without a trailing newline keeps its text and gets the capture on its own line", () => {
  mkdirSync(notesDir, { recursive: true });
  writeFileSync(join(notesDir, "2026-12-02.md"), "# 2026-12-02\n\nwritten by hand");
  appendCapture(notesDir, "captured", at);
  expect(readDailyNote(notesDir, "2026-12-02")).toBe("# 2026-12-02\n\nwritten by hand\n- 09:05 captured\n");
});
