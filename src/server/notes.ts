import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// The only code that touches the notes folder. It reads notes and appends to them;
// it never rewrites, truncates or deletes a note file.

const pad = (n: number) => String(n).padStart(2, "0");

/** The local date as `YYYY-MM-DD`: the name of that day's daily note. */
export function localDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The local time as `HH:MM`. */
export function localTime(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** A capture is one line: line breaks (and the whitespace around them) become one space. */
export function cleanCapture(text: string): string {
  return text.replace(/\s*[\r\n]+\s*/g, " ").trim();
}

function dailyNotePath(notesDir: string, date: string): string {
  return join(notesDir, `${date}.md`);
}

/** The daily note's markdown, or "" when there is no note for that date yet. */
export function readDailyNote(notesDir: string, date: string): string {
  const path = dailyNotePath(notesDir, date);
  return existsSync(path) ? readFileSync(path, "utf8") : "";
}

/** Appends `- HH:MM <text>` to the daily note for `at`, creating the note if needed. Throws if it can't. */
export function appendCapture(notesDir: string, text: string, at: Date): { date: string; markdown: string } {
  const date = localDate(at);
  const path = dailyNotePath(notesDir, date);
  mkdirSync(notesDir, { recursive: true });
  try {
    writeFileSync(path, `# ${date}\n\n`, { flag: "wx" }); // create only; never overwrite
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "EEXIST") throw err;
  }
  const before = readFileSync(path, "utf8");
  const line = `- ${localTime(at)} ${text}\n`;
  appendFileSync(path, before === "" || before.endsWith("\n") ? line : `\n${line}`);
  return { date, markdown: readFileSync(path, "utf8") };
}
