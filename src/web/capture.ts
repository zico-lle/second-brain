// The capture box's logic, kept out of App.tsx so it can be tested without a browser.

export type DailyNote = { date: string; markdown: string };
export type SaveResult = { ok: true; note: DailyNote } | { ok: false; error: string };

type ElementLike = { tagName: string; isContentEditable?: boolean };

/** True when keys typed now go into a text field, so the capture key must not fire. */
export function isTypingTarget(el: ElementLike | null): boolean {
  if (!el) return false;
  return ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName.toUpperCase()) || el.isContentEditable === true;
}

/** Saves one capture. Any failure, from the server or the network, comes back as an error to show. */
export async function saveCapture(text: string, fetchFn: typeof fetch = fetch): Promise<SaveResult> {
  try {
    const res = await fetchFn("/api/captures", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    const body = (await res.json().catch(() => null)) as (Partial<DailyNote> & { error?: string }) | null;
    if (!res.ok || !body) return { ok: false, error: body?.error ?? `Could not save (HTTP ${res.status})` };
    return { ok: true, note: body as DailyNote };
  } catch (err) {
    return { ok: false, error: `Could not save: ${(err as Error).message}` };
  }
}
