import { HelloHybrid } from "./components/HelloHybrid";
import { FamilyBoard } from "./components/FamilyBoard";
import { SnapFlyer } from "./components/SnapFlyer";
import { OutageCard } from "./components/OutageCard";
import { PrivateCheckin } from "./components/PrivateCheckin";
import { WeeklyRecap } from "./components/WeeklyRecap";
import { RemoteConfigPanel } from "./components/RemoteConfigPanel";
import { DEMO_FAMILY } from "./demo/clatterbuck";
import { useEffect, useState } from "react";
import "./App.css";

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    addEventListener("online", on); addEventListener("offline", off);
    return () => { removeEventListener("online", on); removeEventListener("offline", off); };
  }, []);
  return online;
}

const NAV = [
  ["ask", "Ask"], ["board", "Board"], ["flyer", "Flyer"], ["outage", "Wi‑Fi out"],
  ["private", "Private"], ["recap", "Fridge sheet"], ["config", "Behind the scenes"],
];

export default function App() {
  const online = useOnline();
  return (
    <div className="shell">
      <header className="hero">
        <div className="topline">
          <p className="brand">🔥 Hearth</p>
          <span className={`wifi ${online ? "on" : "off"}`}>
            {online ? "Wi‑Fi on" : "Wi‑Fi off · still working"}
          </span>
        </div>
        <h1>Family kitchen table that still works when the internet doesn’t.</h1>
        <p className="sub">
          Demo household: <strong>{DEMO_FAMILY.name}</strong> — {DEMO_FAMILY.tagline}
        </p>
        <ul className="members">
          {DEMO_FAMILY.members.map((m) => (
            <li key={m.id}>
              <span>{m.name}</span>
              <em>{m.role}</em>
            </li>
          ))}
        </ul>
      </header>
      <nav className="jump">
        {NAV.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
      </nav>
      <main className="stack">
        <HelloHybrid />
        <FamilyBoard />
        <SnapFlyer />
        <OutageCard />
        <PrivateCheckin />
        <WeeklyRecap />
        <RemoteConfigPanel />
      </main>
      <footer className="foot">
        #BuildHybridAI · Firebase AI Logic hybrid · Spark plan · Apache-2.0
      </footer>
    </div>
  );
}
