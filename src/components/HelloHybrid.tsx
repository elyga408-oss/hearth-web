import { useState } from "react";
import {
  getHybridModel,
  InferenceMode,
  isFirebaseConfigured,
} from "../lib/firebase";
import { DEMO_FAMILY } from "../demo/clatterbuck";
import { InferenceBadge } from "./InferenceBadge";

type Source = "on_device" | "in_cloud" | "unknown" | null;

function mapSource(raw: unknown): Source {
  if (raw === "on_device" || raw === "ON_DEVICE") return "on_device";
  if (raw === "in_cloud" || raw === "IN_CLOUD") return "in_cloud";
  if (raw == null) return null;
  return "unknown";
}

export function HelloHybrid() {
  const configured = isFirebaseConfigured();
  const [prompt, setPrompt] = useState<string>(DEMO_FAMILY.samplePrompt);
  const [answer, setAnswer] = useState("");
  const [source, setSource] = useState<Source>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deviceReady, setDeviceReady] = useState(false);

  async function prepareOnDevice() {
    setError(null);
    setBusy(true);
    setProgress(0);
    try {
      const model = getHybridModel(InferenceMode.PREFER_ON_DEVICE);
      await model.initializeDeviceModel((val) => {
        setProgress(Math.round(val * 10000) / 100);
      });
      setDeviceReady(true);
      setProgress(100);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not prepare on-device model. Cloud fallback still works in PREFER_ON_DEVICE.",
      );
      setDeviceReady(false);
    } finally {
      setBusy(false);
    }
  }

  async function runPrompt() {
    setError(null);
    setBusy(true);
    setAnswer("");
    setSource(null);
    try {
      const model = getHybridModel(InferenceMode.PREFER_ON_DEVICE);
      const result = await model.generateContent(prompt);
      const text = result.response.text();
      // inferenceSource available on hybrid responses (JS SDK v12.5+)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rawSource = (result.response as any).inferenceSource as unknown;
      setSource(mapSource(rawSource));
      setAnswer(text);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Generate failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="ask" className="panel">
      <header className="panel-head">
        <div>
          <p className="eyebrow">Everyday help</p>
          <h2>Ask Hearth</h2>
          <p className="plain">Quick help for the family, answered on this computer when it can.</p>
          <details className="how"><summary>How it works</summary><p className="lede">
            One prompt through Firebase AI Logic. Badge shows whether the answer
            ran <strong>on this computer</strong> or in the <strong>cloud</strong>.
          </p></details>
        </div>
        <InferenceBadge source={source} />
      </header>

      {!configured && (
        <div className="callout warn">
          <strong>Firebase not configured yet.</strong> Create a Spark
          project (no billing), copy <code>.env.example</code> →{" "}
          <code>.env.local</code>, then restart <code>npm run dev</code>.
        </div>
      )}

      <label className="field">
        <span>Prompt for {DEMO_FAMILY.name}</span>
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={4}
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
          onClick={runPrompt}
          disabled={!configured || busy || !prompt.trim()}
        >
          {busy ? "Thinking…" : "Generate"}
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
            <span>Reply</span>
            <InferenceBadge source={source} />
          </div>
          <p>{answer}</p>
        </article>
      )}

      <p className="hint tech">
        Chrome on-device: enable{" "}
        <code>chrome://flags/#prompt-api-for-gemini-nano-multimodal-input</code>
        , then prepare the model. In another browser without Nano, the same
        button should badge <em>cloud</em>.
      </p>
    </section>
  );
}
