import { useEffect, useState, type FormEvent } from "react";
import type { User } from "firebase/auth";
import { DEMO_FAMILY } from "../demo/clatterbuck";
import {
  isFirebaseConfigured,
  signInWithGoogle,
  finishRedirectSignIn,
  signOutUser,
  watchAuth,
  type BoardItem,
  type BoardItemType,
} from "../lib/firebase";
import {
  addBoardItem,
  demoBoardItems,
  ensureFamilyMembership,
  listBoardItems,
  removeBoardItem,
} from "../lib/board";

const TYPE_LABEL: Record<BoardItemType, string> = {
  note: "Note",
  list: "List",
  event: "Event",
};

export function FamilyBoard() {
  const configured = isFirebaseConfigured();
  const [user, setUser] = useState<User | null>(null);
  const [items, setItems] = useState<BoardItem[]>(() => demoBoardItems());
  const [mode, setMode] = useState<"demo" | "sync">("demo");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [type, setType] = useState<BoardItemType>("note");

  useEffect(() => {
    if (!configured) return;
    finishRedirectSignIn().catch((e) =>
      setError(`Sign-in failed: ${(e as { code?: string })?.code || (e as Error)?.message}`),
    );
    return watchAuth((u) => setUser(u));
  }, [configured]);

  useEffect(() => {
    if (!user || !configured) {
      setMode("demo");
      setItems(demoBoardItems());
      return;
    }
    let cancelled = false;
    (async () => {
      setBusy(true);
      setError(null);
      try {
        await ensureFamilyMembership(
          DEMO_FAMILY.familyId,
          user.uid,
          user.displayName || user.email || "Clatterbuck guest",
        );
        const remote = await listBoardItems(DEMO_FAMILY.familyId);
        if (!cancelled) {
          setItems(remote);
          setMode("sync");
        }
      } catch (e) {
        if (!cancelled) {
          setError(
            e instanceof Error
              ? e.message
              : "Could not sync Family Board (Firestore offline cache still helps once rules + Auth are live).",
          );
          setMode("demo");
          setItems(demoBoardItems());
        }
      } finally {
        if (!cancelled) setBusy(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, configured]);

  async function onSignIn() {
    setError(null);
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (e) {
      console.warn("[Hearth] sign-in error", e);
      const code = (e as { code?: string })?.code;
      setError(`Sign-in failed${code ? ` (${code})` : ""}: ${e instanceof Error ? e.message : "unknown error"}`);
    } finally {
      setBusy(false);
    }
  }

  async function onAdd(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const draft: BoardItem = {
      id: `local-${Date.now()}`,
      type,
      title: title.trim(),
      body: body.trim(),
      createdBy: user?.displayName || "June Clatterbuck",
      createdAtMs: Date.now(),
    };
    setTitle("");
    setBody("");
    if (mode === "demo" || !user) {
      setItems((prev) => [draft, ...prev]);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const id = await addBoardItem(DEMO_FAMILY.familyId, {
        type: draft.type,
        title: draft.title,
        body: draft.body,
        createdBy: draft.createdBy,
        createdAtMs: draft.createdAtMs,
      });
      setItems((prev) => [{ ...draft, id }, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Add failed");
      setItems((prev) => [draft, ...prev]);
    } finally {
      setBusy(false);
    }
  }

  async function onRemove(id: string) {
    if (mode === "sync" && user) {
      try {
        await removeBoardItem(DEMO_FAMILY.familyId, id);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Delete failed");
      }
    }
    setItems((prev) => prev.filter((x) => x.id !== id));
  }

  return (
    <section id="board" className="panel">
      <header className="panel-head">
        <div>
          <p className="eyebrow">Family board</p>
          <h2>Notes, lists & events</h2>
          <p className="plain">The fridge door, shared. Keeps working offline and syncs when Wi‑Fi returns.</p>
          <details className="how"><summary>How it works</summary><p className="lede">
            Firestore with <code>persistentLocalCache</code> — works offline,
            syncs when the kitchen Wi‑Fi comes back. Demo data is the
            Clatterbucks only.
          </p></details>
        </div>
        <span className={`badge ${mode === "sync" ? "badge-device" : "badge-unknown"}`}>
          {mode === "sync" ? "signed in · syncing" : "demo · local"}
        </span>
      </header>

      <div className="auth-row">
        {user ? (
          <>
            <span className="auth-who">
              Signed in as {user.displayName || user.email}
            </span>
            <button
              type="button"
              className="btn secondary"
              onClick={() => signOutUser()}
              disabled={busy}
            >
              Sign out
            </button>
          </>
        ) : (
          <button
            type="button"
            className="btn secondary"
            onClick={onSignIn}
            disabled={!configured || busy}
          >
            Sign in with Google
          </button>
        )}
      </div>

      <form className="board-form" onSubmit={onAdd}>
        <label className="field">
          <span>Type</span>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as BoardItemType)}
            disabled={busy}
          >
            <option value="note">Note</option>
            <option value="list">List</option>
            <option value="event">Event</option>
          </select>
        </label>
        <label className="field">
          <span>Title</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Book fair reminder"
            disabled={busy}
          />
        </label>
        <label className="field">
          <span>Details</span>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={3}
            placeholder="What the fridge needs to know…"
            disabled={busy}
          />
        </label>
        <button type="submit" className="btn primary" disabled={busy || !title.trim()}>
          Pin to board
        </button>
      </form>

      {error && <p className="error">{error}</p>}

      <ul className="board-list">
        {items.map((item) => (
          <li key={item.id} className="board-card">
            <div className="board-card-top">
              <span className="chip">{TYPE_LABEL[item.type]}</span>
              <button
                type="button"
                className="linkish"
                onClick={() => onRemove(item.id)}
              >
                Remove
              </button>
            </div>
            <h3>{item.title}</h3>
            <pre>{item.body}</pre>
            <p className="board-meta">
              {item.createdBy} ·{" "}
              {new Date(item.createdAtMs).toLocaleString(undefined, {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
