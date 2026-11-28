import { useEffect, useState } from "react";
import {
  getHybridModel,
  InferenceMode,
  isFirebaseConfigured,
} from "../lib/firebase";
import { getFeatureMode } from "../lib/remoteConfig";
import { DEMO_FAMILY } from "../demo/clatterbuck";
import { InferenceBadge } from "./InferenceBadge";

type Source = "on_device" | "in_cloud" | "unknown" | null;

type CheckinEntry = {
  id: string;
  text: string;
  createdAtMs: number;
};

const STORAGE_KEY = "hearth.privateCheckins.v1";

function mapSource(raw: unknown): Source {
  if (raw === "on_device" || raw === "ON_DEVICE") return "on_device";
  if (raw === "in_cloud" || raw === "IN_CLOUD") return "in_cloud";
  if (raw == null) return null;
  return "unknown";
}

function loadEntries(): CheckinEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CheckinEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveEntries(entries: CheckinEntry[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

/**
 * Feature 5 — Private Check-in.
 * Notes never leave the device (localStorage only).
 * Summaries use ONLY_ON_DEVICE; if Nano isn’t available, refuse — never cloud.
 */
export function PrivateCheckin() {
  const configured = isFirebaseConfigured();
  const [entries, setEntries] = useState<CheckinEntry[]>([]);
  const [draft, setDraft] = useState("");
  const [digest, setDigest] = useState("");
  const [source, setSource] = useState<Source>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [deviceReady, setDeviceReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setEntries(loadEntries());
  }, []);

  function addEntry() {
    const text = draft.trim();
    if (!text) return;
    const next = [
      {
        id: `pc-${Date.now()}`,
        text,
        createdAtMs: Date.now(),
      },
      ...entries,
    ].slice(0, 40);
    setEntries(next);
    saveEntries(next);
    setDraft("");
    setError(null);
  }

  function clearAll() {
    setEntries([]);
    saveEntries([]);
    setDigest("");
    setSource(null);
  }

  async function prepareOnDevice() {
    setError(null);
    setBusy(true);
    setProgress(0);
    try {
      const model = getHybridModel(InferenceMode.ONLY_ON_DEVICE);
      await model.initializeDeviceModel((val) => {
        setProgress(Math.round(val * 10000) / 100);
      });
      setDeviceReady(true);
      setProgress(100);
    } catch (e) {
      setDeviceReady(false);
      setError(
        e instanceof Error
          ? e.message
          : "On-device model isn’t available. Private Check-in will not send notes to the cloud.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function summarizeWeek() {
    setError(null);
    setBusy(true);
    setDigest("");
    setSource(null);
    if (entries.length === 0) {
      setError("Add a private note first — nothing to summarize yet.");
      setBusy(false);
      return;
    }
    try {
      const mode = getFeatureMode("checkin");
      const safeMode =
        mode === InferenceMode.ONLY_ON_DEVICE
          ? mode
          : InferenceMode.ONLY_ON_DEVICE;
      const model = getHybridModel(safeMode);
      const blob = entries
        .slice(0, 12)
        .map(
          (e) =>
            `- (${new Date(e.createdAtMs).toLocaleString()}): ${e.text}`,
        )
        .join("\n");
      const prompt =
        `You are Hearth for the fictional ${DEMO_FAMILY.name}. ` +
        `These private check-in notes never leave the device. ` +
        `Write a warm 3–5 sentence "how's the week going" digest for a family meeting. ` +
        `No medical advice. Stay grounded in the notes.\n\nNOTES:\n${blob}`;
      const result = await model.generateContent(prompt);
      const text = result.response.text();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rawSource = (result.response as any).inferenceSource as unknown;
      const mapped = mapSource(rawSource);
      if (mapped === "in_cloud") {
        setSource(mapped);
        setError(
          "Refused: summary came from the cloud. Private Check-in is ONLY_ON_DEVICE — prepare Nano and try again. Your notes stayed on this device.",
        );
        return;
      }
      setSource(mapped || "on_device");
      setDigest(text);
    } catch (e) {
      setError(
        e instanceof Error
          ? `${e.message} — Refusing cloud fallback. Notes stay on this computer.`
          : "Could not summarize on-device. Refusing cloud fallback.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="private" className="panel">
      <header className="panel-head">
        <div>
          <p className="eyebrow">Private check-in</p>
          <h2>Notes that never leave this computer</h2>
          <p className="plain">For the worries you don’t want on a server. Never sent to the cloud.</p>
          <details className="how"><summary>How it works</summary><p className="lede">
            Journal-style notes in <code>localStorage</code> only. Digests use{" "}
            <code>ONLY_ON_DEVICE</code>. If Nano isn’t here, Hearth refuses —
            never a silent cloud send.
          </p></details>
        </div>
        <InferenceBadge source={source} />
      </header>

      {!configured && (
        <div className="callout warn">
          Firebase keys required to run the on-device model (notes still save locally).
        </div>
      )}

      <label className="field">
        <span>Private note (Moss’s lane)</span>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={3}
          placeholder="How’s the week feeling? Stays on this computer."
          disabled={busy}
        />
      </label>

      <div className="actions">
        <button
          type="button"
          className="btn primary"
          onClick={addEntry}
          disabled={busy || !draft.trim()}
        >
          Save privately
        </button>
        <button
          type="button"
          className="btn secondary"
          onClick={prepareOnDevice}
          disabled={!configured || busy}
        >
          {deviceReady ? "On-device ready" : "Prepare on-device model"}
        </button>
        <button
          type="button"
          className="btn secondary"
          onClick={summarizeWeek}
          disabled={!configured || busy || entries.length === 0}
        >
          {busy ? "Summarizing…" : "Week digest (on-device only)"}
        </button>
        <button
          type="button"
          className="btn secondary"
          onClick={clearAll}
          disabled={busy || entries.length === 0}
        >
          Clear local notes
        </button>
      </div>

      {progress != null && progress < 100 && (
        <div className="progress-wrap" aria-live="polite">
          <div className="progress-label">
            Downloading Gemini Nano… {progress.toFixed(1)}%
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      {error && <p className="error">{error}</p>}

      {digest && (
        <article className="answer">
          <div className="answer-meta">
            <span>Week digest</span>
            <InferenceBadge source={source} />
          </div>
          <p>{digest}</p>
        </article>
      )}

      {entries.length > 0 && (
        <ul className="checkin-list">
          {entries.map((e) => (
            <li key={e.id}>
              <time>{new Date(e.createdAtMs).toLocaleString()}</time>
              <p>{e.text}</p>
            </li>
          ))}
        </ul>
      )}

      <p className="hint tech">
        Privacy router: without Nano, the digest button fails closed. Notes are
        never written to Firestore.
      </p>
    </section>
  );
}
