import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { afterSave, isTypingTarget, saveCapture, type DailyNote, type Screen } from "./capture";

// The home screen: today's daily note with the capture box. `n` (outside a text field) focuses it.
export function App() {
  const [{ note, text, error }, setScreen] = useState<Screen>({ note: null, text: "", error: null });
  const [saving, setSaving] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/notes/today")
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const loaded = (await res.json()) as DailyNote;
        setScreen((s) => ({ ...s, note: loaded }));
      })
      .catch((err: Error) => setScreen((s) => ({ ...s, error: `Could not load today's note: ${err.message}` })));
  }, []);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "n" || e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(document.activeElement)) return;
      e.preventDefault();
      input.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") return e.currentTarget.blur();
    if (e.key !== "Enter" || saving || !text.trim()) return;
    setSaving(true);
    const result = await saveCapture(text);
    setSaving(false);
    setScreen((s) => afterSave(s, result));
  }

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", maxWidth: 640, margin: "2rem auto", padding: "0 1rem" }}>
      <h1>{note?.date ?? "Today"}</h1>
      <label style={{ display: "block" }}>
        Capture
        <input
          ref={input}
          value={text}
          onChange={(e) => {
            const typed = e.target.value;
            setScreen((s) => ({ ...s, text: typed }));
          }}
          onKeyDown={onKeyDown}
          placeholder="Press n, type a thought, press Enter"
          style={{ display: "block", width: "100%", boxSizing: "border-box", fontSize: "1rem", padding: "0.5rem" }}
        />
      </label>
      {error && (
        <p role="alert" style={{ color: "#b00020" }}>
          {error}
        </p>
      )}
      {note && (
        <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", marginTop: "1rem" }}>
          {note.markdown || "Nothing captured today yet."}
        </div>
      )}
    </main>
  );
}
