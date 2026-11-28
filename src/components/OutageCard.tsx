import { useState } from "react";
import {
  getHybridModel,
  InferenceMode,
  isFirebaseConfigured,
} from "../lib/firebase";
import { getFeatureMode } from "../lib/remoteConfig";
import { DEMO_FAMILY } from "../demo/clatterbuck";
import { InferenceBadge } from "./InferenceBadge";

type Source = "on_device" | "in_cloud" | "unknown" | null;

function mapSource(raw: unknown): Source {
  if (raw === "on_device" || raw === "ON_DEVICE") return "on_device";
  if (raw === "in_cloud" || raw === "IN_CLOUD") return "in_cloud";
  if (raw == null) return null;
  return "unknown";
}

const SAMPLE_Q = "Where's the water shut-off?";

/**
 * Feature 4 — Outage Card / Family Binder.
 * Answers are grounded in binder text and MUST stay ONLY_ON_DEVICE
 * (airplane-mode demo). Never silent cloud fallback.
 */
export function OutageCard() {
  const configured = isFirebaseConfigured();
  const [question, setQuestion] = useState(SAMPLE_Q);
  const [answer, setAnswer] = useState("");
  const [source, setSource] = useState<Source>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [deviceReady, setDeviceReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showBinder, setShowBinder] = useState(false);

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
          : "On-device model isn’t available. Outage Card refuses the cloud on purpose — prepare Gemini Nano in Chrome, or read the binder below.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function askBinder() {
    setError(null);
    setBusy(true);
    setAnswer("");
    setSource(null);
    try {
      // Privacy: outage stays on-device even if Remote Config is mis-set.
      const mode = getFeatureMode("outage");
      const safeMode =
        mode === InferenceMode.ONLY_ON_DEVICE
          ? mode
          : InferenceMode.ONLY_ON_DEVICE;
      const model = getHybridModel(safeMode);
      const prompt =
        `You are Hearth's Outage Card for the fictional ${DEMO_FAMILY.name}. ` +
        `Answer ONLY from the binder text below. If the binder doesn't say, say you don't know. ` +
        `Be short and practical. No medical advice.\n\n` +
        `BINDER:\n${DEMO_FAMILY.binderText}\n\n` +
        `QUESTION: ${question.trim()}`;
      const result = await model.generateContent(prompt);
      const text = result.response.text();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rawSource = (result.response as any).inferenceSource as unknown;
      const mapped = mapSource(rawSource);
      if (mapped === "in_cloud") {
        setSource(mapped);
        setError(
          "Refused: the model answered from the cloud. Outage Card is ONLY_ON_DEVICE — prepare Nano and try again, or read the binder.",
        );
        setAnswer("");
        return;
      }
      setSource(mapped || "on_device");
      setAnswer(text);
    } catch (e) {
      setError(
        e instanceof Error
          ? `${e.message} — Outage Card stays on this computer. Prepare the on-device model, or open the binder.`
          : "Could not answer on-device. Refusing cloud fallback.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="outage" className="panel">
      <header className="panel-head">
        <div>
          <p className="eyebrow">When the Wi‑Fi’s out</p>
          <h2>Family binder</h2>
          <p className="plain">Where’s the shut‑off? The binder answers, even in airplane mode.</p>
          <details className="how"><summary>How it works</summary><p className="lede">
            Household facts grounded in the binder. Inference mode{" "}
            <code>ONLY_ON_DEVICE</code> — if Nano isn’t here, Hearth refuses
            the cloud and you can still read the binder offline.
          </p></details>
        </div>
        <InferenceBadge source={source} />
      </header>

      {!configured && (
        <div className="callout warn">
          Firebase keys required in <code>.env.local</code>.
        </div>
      )}

      <label className="field">
        <span>Ask the binder</span>
        <textarea
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          rows={2}
          disabled={busy}
        />
      </label>

      <div className="actions">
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
          className="btn primary"
          onClick={askBinder}
          disabled={!configured || busy || !question.trim()}
        >
          {busy ? "Looking…" : "Ask on this computer"}
        </button>
        <button
          type="button"
          className="btn secondary"
          onClick={() => setShowBinder((v) => !v)}
        >
          {showBinder ? "Hide binder" : "Show binder"}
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

      {answer && (
        <article className="answer">
          <div className="answer-meta">
            <span>Binder answer</span>
            <InferenceBadge source={source} />
          </div>
          <p>{answer}</p>
        </article>
      )}

      {showBinder && (
        <pre className="binder-text">{DEMO_FAMILY.binderText}</pre>
      )}

      <p className="hint tech">
        Demo tip: turn on airplane mode after preparing Nano — the board cache
        and binder still work; this card must not call the cloud.
      </p>
    </section>
  );
}
