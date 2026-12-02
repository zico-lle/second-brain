import { Hono } from "hono";
import type { Database } from "bun:sqlite";
import { countEvents, recordEvent } from "./db";
import { appendCapture, cleanCapture, localDate, readDailyNote } from "./notes";

export type AppOptions = {
  /** The folder that holds the markdown notes: `<DATA_DIR>/notes`. */
  notesDir: string;
  /** The clock. Tests inject one; one reading per request names the file, the line's time and the event's day. */
  now?: () => Date;
};

// The API. Every route the UI calls lives under /api. /health answers once the app can serve.
export function createApp(db: Database, { notesDir, now = () => new Date() }: AppOptions): Hono {
  const app = new Hono();
  app.get("/health", (c) => c.text("ok"));
  app.get("/api/events/count", (c) => c.json(countEvents(db)));

  app.get("/api/notes/today", (c) => {
    const date = localDate(now());
    return c.json({ date, markdown: readDailyNote(notesDir, date) });
  });

  app.post("/api/captures", async (c) => {
    const at = now();
    const body = (await c.req.json().catch(() => null)) as { text?: unknown } | null;
    if (typeof body?.text !== "string") return c.json({ error: "Expected { text: string }" }, 400);
    const text = cleanCapture(body.text);
    if (!text) return c.json({ error: "Nothing to save" }, 400);

    let saved: { date: string; markdown: string };
    try {
      saved = appendCapture(notesDir, text, at);
    } catch (err) {
      console.error("capture failed:", err);
      return c.json({ error: `Could not save: ${(err as Error).message}` }, 500);
    }
    // The thought is saved. A failed event write is logged, never reported as a failed save,
    // so a retry can't append the same line twice.
    try {
      recordEvent(db, "note_captured", { note: saved.date, day: saved.date }, at);
    } catch (err) {
      console.error("recording note_captured failed:", err);
    }
    return c.json(saved);
  });

  return app;
}
