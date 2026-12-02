import { afterEach, beforeEach, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Database } from "bun:sqlite";
import { createApp } from "./app";
import { openDb, recordEvent } from "./db";

let dir: string;
let notesDir: string;
let db: Database;
const at = new Date(2026, 11, 2, 9, 5); // local time
const now = () => at;
const notePath = () => join(notesDir, "2026-12-02.md");

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "app-test-"));
  notesDir = join(dir, "notes");
  db = openDb(join(dir, "app.db"));
});

afterEach(() => {
  db.close(); // close before deleting: Windows refuses to delete an open file
  rmSync(dir, { recursive: true, force: true });
});

const capture = (app: ReturnType<typeof createApp>, body: unknown) =>
  app.request("/api/captures", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

const events = () => db.query("SELECT type, note, day FROM events").all();

test("health answers ok", async () => {
  const res = await createApp(db, { notesDir }).request("/health");
  expect(res.status).toBe(200);
  expect(await res.text()).toBe("ok");
});

test("a capture shows in today's note and survives a restart as plain markdown", async () => {
  const app = createApp(db, { notesDir, now });
  expect(await (await app.request("/api/notes/today")).json()).toEqual({ date: "2026-12-02", markdown: "" });

  const res = await capture(app, { text: "  a thought\n" });
  expect(res.status).toBe(200);
  const saved = { date: "2026-12-02", markdown: "# 2026-12-02\n\n- 09:05 a thought\n" };
  expect(await res.json()).toEqual(saved);
  expect(await (await app.request("/api/notes/today")).json()).toEqual(saved);

  db.close();
  db = openDb(join(dir, "app.db"));
  const restarted = createApp(db, { notesDir, now });
  expect(await (await restarted.request("/api/notes/today")).json()).toEqual(saved);
  expect(readFileSync(notePath(), "utf8")).toBe(saved.markdown);
});

test("an empty, whitespace-only or missing capture is not saved", async () => {
  const app = createApp(db, { notesDir, now });
  for (const body of [{ text: "" }, { text: " \n\t " }, {}, { text: 3 }]) {
    const res = await capture(app, body);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBeString();
  }
  expect(existsSync(notePath())).toBe(false);
  expect(events()).toEqual([]);
});

test("a failed save answers with an error and records no event", async () => {
  writeFileSync(notesDir, "a file where the notes folder should be");
  const res = await capture(createApp(db, { notesDir, now }), { text: "lost?" });
  expect(res.status).toBe(500);
  expect((await res.json()).error).toStartWith("Could not save");
  expect(events()).toEqual([]);
});

test("each capture records exactly one note_captured event for its note and local day", async () => {
  const app = createApp(db, { notesDir, now });
  await capture(app, { text: "one" });
  await capture(app, { text: "two" });
  const row = { type: "note_captured", note: "2026-12-02", day: "2026-12-02" };
  expect(events()).toEqual([row, row]);
  expect(await (await app.request("/api/events/count")).json()).toEqual({ note_captured: 2 });
});

test("a capture still succeeds when its event can't be recorded", async () => {
  db.exec("DROP TABLE events");
  const res = await capture(createApp(db, { notesDir, now }), { text: "kept" });
  expect(res.status).toBe(200);
  expect(readFileSync(notePath(), "utf8")).toContain("- 09:05 kept\n");
});

test("a database from before events had note and day gains the columns", () => {
  const legacyPath = join(dir, "legacy.db");
  const legacy = new Database(legacyPath, { create: true });
  legacy.exec("CREATE TABLE events (id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT NOT NULL, at TEXT NOT NULL)");
  legacy.close();
  const upgraded = openDb(legacyPath);
  try {
    recordEvent(upgraded, "note_captured", { note: "2026-12-02", day: "2026-12-02" }, at);
    expect(upgraded.query("SELECT type, note, day FROM events").all()).toEqual([
      { type: "note_captured", note: "2026-12-02", day: "2026-12-02" },
    ]);
  } finally {
    upgraded.close();
  }
});

test("stats prints the same format with no database at all", () => {
  const empty = mkdtempSync(join(tmpdir(), "stats-test-"));
  try {
    const p = Bun.spawnSync(["bun", "scripts/stats.ts"], { env: { ...process.env, DATA_DIR: empty }, stdout: "pipe" });
    expect(p.stdout.toString().trim()).toBe("note_captured 0");
  } finally {
    rmSync(empty, { recursive: true, force: true });
  }
});
