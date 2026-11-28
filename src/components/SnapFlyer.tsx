import { useState } from "react";
import {
  getHybridModel,
  flyerEventSchema,
  InferenceMode,
  isFirebaseConfigured,
} from "../lib/firebase";
import { InferenceBadge } from "./InferenceBadge";

type Source = "on_device" | "in_cloud" | "unknown" | null;

type FlyerEvent = {
  title: string;
  date?: string;
  time?: string;
  place?: string;
  whatToBring?: string;
  notes?: string;
};

function mapSource(raw: unknown): Source {
  if (raw === "on_device" || raw === "ON_DEVICE") return "on_device";
  if (raw === "in_cloud" || raw === "IN_CLOUD") return "in_cloud";
  if (raw == null) return null;
  return "unknown";
}

function fileToInlineData(file: File): Promise<{ mimeType: string; data: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read photo"));
    reader.onload = () => {
      const result = String(reader.result || "");
      const comma = result.indexOf(",");
      const data = comma >= 0 ? result.slice(comma + 1) : result;
      resolve({ mimeType: file.type || "image/jpeg", data });
    };
    reader.readAsDataURL(file);
  });
}

/** Models sometimes wrap JSON in ``` fences even with responseMimeType=json. */
function parseJsonLoose(text: string): unknown {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced?.[1]) return JSON.parse(fenced[1].trim());
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(trimmed.slice(start, end + 1));
    throw new Error("Flyer response was not valid JSON");
  }
}

/** On-device models can ignore the schema and rename keys (event, location, ...). */
function normalizeEvent(item: unknown): FlyerEvent {
  const o = (item ?? {}) as Record<string, unknown>;
  const pick = (...keys: string[]) => {
    for (const k of keys) {
      const v = o[k];
      if (typeof v === "string" && v.trim()) return v.trim();
    }
    return "";
  };
  return {
    title: pick("title", "event", "event_name", "eventName", "name"),
    date: pick("date"),
    time: pick("time"),
    place: pick("place", "location", "venue"),
    whatToBring: pick("whatToBring", "what_to_bring", "bring", "payment_method").replace(/^bring:?\s+/i, ""),
    notes: pick("notes", "note", "description"),
  };
}

export function SnapFlyer() {
  const configured = isFirebaseConfigured();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [events, setEvents] = useState<FlyerEvent[]>([]);
  const [source, setSource] = useState<Source>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [raw, setRaw] = useState("");

  function onPick(f: File | null) {
    setFile(f);
    setEvents([]);
    setSource(null);
    setRaw("");
    setError(null);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(f ? URL.createObjectURL(f) : null);
  }

  async function extract() {
    if (!file) return;
    setBusy(true);
    setError(null);
    setEvents([]);
    setSource(null);
    try {
      const inline = await fileToInlineData(file);
      const model = getHybridModel(InferenceMode.PREFER_ON_DEVICE, {
        responseMimeType: "application/json",
        responseSchema: flyerEventSchema,
      });
      const result = await model.generateContent([
        {
          type: "text",
          text:
            "You are helping the Clatterbuck family. Read this school/community flyer photo. " +
            "Extract every event as structured JSON. " +
            'Return {"events": [...]} using exactly these keys: title, date, time, place, whatToBring, notes. ' +
            "If a field is unknown, use an empty string. " +
            "Be concise and practical.",
        },
        { type: "inlineData", inlineData: inline },
      ]);
      const text = result.response.text();
      setRaw(text);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rawSource = (result.response as any).inferenceSource as unknown;
      setSource(mapSource(rawSource));
      const parsed = parseJsonLoose(text) as { events?: FlyerEvent[] } | FlyerEvent[];
      const events = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed.events)
          ? parsed.events
          : [];
      setEvents(events.map(normalizeEvent));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Flyer extract failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="flyer" className="panel">
      <header className="panel-head">
        <div>
          <p className="eyebrow">Snap a flyer</p>
          <h2>Photo in, events out</h2>
          <p className="plain">Snap the school flyer and Hearth pulls out the dates.</p>
          <details className="how"><summary>How it works</summary><p className="lede">
            Structured JSON via Firebase AI Logic hybrid (
            <code>PREFER_ON_DEVICE</code>). Badge shows where the extract ran.
          </p></details>
        </div>
        <InferenceBadge source={source} />
      </header>

      {!configured && (
        <div className="callout warn">
          Firebase keys required in <code>.env.local</code> before extracting.
        </div>
      )}

      <label className="field">
        <span>Flyer photo</span>
        <input
          type="file"
          accept="image/*"
          capture="environment"
          disabled={busy}
          onChange={(e) => onPick(e.target.files?.[0] || null)}
        />
      </label>

      {preview && (
        <div className="flyer-preview">
          <img src={preview} alt="Flyer preview" />
        </div>
      )}

      <div className="actions">
        <button
          type="button"
          className="btn primary"
          disabled={!configured || busy || !file}
          onClick={extract}
          aria-busy={busy}
        >
          {busy ? "Reading your flyer…" : "Find the events"}
        </button>
      </div>

      {error && <p className="error">{error}</p>}

      {events.length > 0 && (
        <ul className="board-list">
          {events.map((ev, i) => (
            <li key={`${ev.title}-${i}`} className="board-card">
              <div className="board-card-top">
                <span className="chip">Event</span>
              </div>
              <h3>{ev.title || "Untitled"}</h3>
              <p className="flyer-line">
                {[ev.date, ev.time].filter(Boolean).join(" · ") || "Date/time TBD"}
              </p>
              {ev.place && <p className="flyer-line">Place: {ev.place}</p>}
              {ev.whatToBring && (
                <p className="flyer-line">Bring: {ev.whatToBring}</p>
              )}
              {ev.notes && <p className="flyer-line">{ev.notes}</p>}
            </li>
          ))}
        </ul>
      )}

      {raw && (
        <details className="raw-json">
          <summary>Raw JSON</summary>
          <pre>{raw}</pre>
        </details>
      )}
    </section>
  );
}
