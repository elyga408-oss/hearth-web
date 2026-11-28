import { useState } from "react";
import { isFirebaseConfigured } from "../lib/firebase";
import {
  refreshRemoteConfig,
  snapshotRemoteConfig,
  isRemoteConfigReady,
} from "../lib/remoteConfig";

/**
 * Feature 7 — Remote Config.
 * Modes/prompts per feature without redeploy. Defaults live in code;
 * console params override after Fetch.
 */
export function RemoteConfigPanel() {
  const configured = isFirebaseConfigured();
  const [snap, setSnap] = useState<Record<string, string> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  async function fetchNow() {
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      const activated = await refreshRemoteConfig();
      setSnap(snapshotRemoteConfig());
      setNote(
        activated
          ? "Fetched + activated Remote Config values."
          : "Activated defaults (or cached values). Create string params in Firebase Console → Remote Config to override live.",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Remote Config fetch failed");
      setSnap(snapshotRemoteConfig());
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="config" className="panel">
      <header className="panel-head">
        <div>
          <p className="eyebrow">Behind the scenes</p>
          <h2>Remote Config</h2>
          <p className="plain">Switch where each feature runs without redeploying.</p>
          <details className="how"><summary>How it works</summary><p className="lede">
            Switch each feature’s <code>InferenceMode</code> (and optional
            prompt overrides) without redeploying — useful for the live demo.
          </p></details>
        </div>
        <span className={`badge ${isRemoteConfigReady() ? "badge-device" : "badge-unknown"}`}>
          {isRemoteConfigReady() ? "fetched" : "defaults"}
        </span>
      </header>

      {!configured && (
        <div className="callout warn">
          Firebase keys required in <code>.env.local</code>.
        </div>
      )}

      <div className="actions">
        <button
          type="button"
          className="btn primary"
          onClick={fetchNow}
          disabled={!configured || busy}
        >
          {busy ? "Fetching…" : "Fetch Remote Config"}
        </button>
      </div>

      {note && <p className="hint tech">{note}</p>}
      {error && <p className="error">{error}</p>}

      {snap && (
        <pre className="binder-text">{JSON.stringify(snap, null, 2)}</pre>
      )}

      <p className="hint tech">
        Console keys (optional): <code>mode_hello</code>,{" "}
        <code>mode_flyer</code>, <code>mode_outage</code>,{" "}
        <code>mode_checkin</code>, <code>mode_recap</code> — values{" "}
        <code>only_on_device</code> / <code>prefer_on_device</code> /{" "}
        <code>prefer_in_cloud</code>. Optional <code>prompt_*</code> strings.
      </p>
    </section>
  );
}
