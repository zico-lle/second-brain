import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { isTypingTarget, saveCapture, type DailyNote } from "./capture";

// The home screen: today's daily note with the capture box. `n` (outside a text field) focuses it.
export function App() {
  const [note, setNote] = useState<DailyNote | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/notes/today")
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setNote((await res.json()) as DailyNote);
      })
      .catch((err: Error) => setError(`Could not load today's note: ${err.message}`));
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
    if (result.ok) {
      setNote(result.note);
      setText("");
      setError(null);
    } else {
      setError(result.error); // the typed text stays in the input
    }
  }

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", maxWidth: 640, margin: "2rem auto", padding: "0 1rem" }}>
      <h1>{note?.date ?? "Today"}</h1>
      <label style={{ display: "block" }}>
        Capture
        <input
          ref={input}
          value={text}
          onChange={(e) => setText(e.target.value)}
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
