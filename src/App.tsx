import { HelloHybrid } from "./components/HelloHybrid";
import { FamilyBoard } from "./components/FamilyBoard";
import { SnapFlyer } from "./components/SnapFlyer";
import { OutageCard } from "./components/OutageCard";
import { PrivateCheckin } from "./components/PrivateCheckin";
import { WeeklyRecap } from "./components/WeeklyRecap";
import { RemoteConfigPanel } from "./components/RemoteConfigPanel";
import { DEMO_FAMILY } from "./demo/clatterbuck";
import "./App.css";

export default function App() {
  return (
    <div className="shell">
      <header className="hero">
        <p className="brand">Hearth</p>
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
