import { useState } from "react";
import { getHybridModel, isFirebaseConfigured } from "../lib/firebase";
import { getFeatureMode, getFeaturePrompt } from "../lib/remoteConfig";
import { DEMO_FAMILY } from "../demo/clatterbuck";
import { demoBoardItems } from "../lib/board";
import { InferenceBadge } from "./InferenceBadge";

type Source = "on_device" | "in_cloud" | "unknown" | null;

function mapSource(raw: unknown): Source {
  if (raw === "on_device" || raw === "ON_DEVICE") return "on_device";
  if (raw === "in_cloud" || raw === "IN_CLOUD") return "in_cloud";
  if (raw == null) return null;
  return "unknown";
}

/** The sheet is shown and printed as plain text, so drop Markdown symbols. */
function toPlainText(md: string): string {
  return md
    .replace(/^\s*#{1,6}\s+/gm, "")
    .replace(/^\s*[*+-]\s+/gm, "• ")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\*(.+?)\*/g, "$1");
}

/**
 * Feature 6 — Weekly Recap + printable fridge sheet.
 * PREFER_IN_CLOUD so judges see a polished cloud summary; badge still honest.
 */
export function WeeklyRecap() {
  const configured = isFirebaseConfigured();
  const [recap, setRecap] = useState("");
  const [source, setSource] = useState<Source>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function runRecap() {
    setError(null);
    setBusy(true);
    setRecap("");
    setSource(null);
    try {
      const items = demoBoardItems();
      const boardBlob = items
        .map(
          (i) =>
            `- [${i.type}] ${i.title}: ${i.body} (by ${i.createdBy})`,
        )
        .join("\n");
      const mode = getFeatureMode("recap");
      const model = getHybridModel(mode);
      const override = getFeaturePrompt("recap");
      const prompt =
        override.trim() ||
        `You are Hearth for the fictional ${DEMO_FAMILY.name}. ` +
          `Write a one-page fridge sheet for the week: short title, 4–6 bullet highlights from the board, ` +
          `one warm closing line. Keep it printable and practical.\n\nBOARD:\n${boardBlob}`;
      const result = await model.generateContent(
        override.trim() ? `${prompt}\n\nBOARD:\n${boardBlob}` : prompt,
      );
      const text = result.response.text();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rawSource = (result.response as any).inferenceSource as unknown;
      setSource(mapSource(rawSource));
      setRecap(toPlainText(text));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Recap failed");
    } finally {
      setBusy(false);
    }
  }

  function printSheet() {
    window.print();
  }

  return (
    <section id="recap" className="panel recap-panel">
      <header className="panel-head">
        <div>
          <p className="eyebrow">Fridge sheet</p>
          <h2>This week, on one page</h2>
          <p className="plain">A printable summary of the week’s board.</p>
          <details className="how"><summary>How it works</summary><p className="lede">
            Cloud-preferred summary of this week’s board (
            <code>PREFER_IN_CLOUD</code>) plus a printable one-pager.
          </p></details>
        </div>
        <InferenceBadge source={source} />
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
          onClick={runRecap}
          disabled={!configured || busy}
        >
          {busy ? "Writing…" : "Make this week’s fridge sheet"}
        </button>
        <button
          type="button"
          className="btn secondary"
          onClick={printSheet}
          disabled={!recap}
        >
          Print
        </button>
      </div>

      {error && <p className="error">{error}</p>}

      {recap && (
        <article className="answer fridge-sheet">
          <div className="answer-meta">
            <span>Fridge sheet</span>
            <InferenceBadge source={source} />
          </div>
          <pre className="fridge-body">{recap}</pre>
        </article>
      )}
    </section>
  );
}
