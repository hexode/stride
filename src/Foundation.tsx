import { useState } from "react";
import {
  levelCount,
  levelOf,
  levelSession,
  prescription,
} from "./conditioning";
import type { Session } from "./core";

export function Foundation({
  history,
  start,
}: {
  history: Session[];
  start: (s: Session) => void;
}) {
  const sessions = history.filter(levelOf);
  const latest = sessions.at(-1);
  const current = latest ? levelOf(latest) : 1;
  const [level, setLevel] = useState(current);
  const [kg, setKg] = useState(
    latest?.items.find((i) => i.exercise.id === "conditioning-goblet")?.sets[0]
      ?.weight || 0,
  );
  const recent = sessions.slice(
    sessions.map((s) => levelOf(s) !== current).lastIndexOf(true) + 1,
  );
  const days = new Set(
    recent
      .filter(
        (s) =>
          s.items.length &&
          s.items.every(
            (i) => i.sets.length && i.sets.every((set) => set.done),
          ),
      )
      .map((s) => new Date(s.startedAt).toDateString()),
  );
  const ready =
    current < levelCount &&
    days.size >= 2 &&
    Date.now() - recent[0].startedAt >= 7 * 86400000;
  return (
    <section className="panel">
      <h2>Foundation</h2>
      <label>
        Level
        <select
          value={level}
          onChange={(e) => setLevel(Number(e.target.value))}
        >
          {Array.from({ length: levelCount }, (_, i) => (
            <option key={i} value={i + 1}>
              {i + 1}
            </option>
          ))}
        </select>
      </label>
      {ready && level === current && (
        <button onClick={() => setLevel(current + 1)}>
          Try level {current + 1} if symptoms are at baseline
        </button>
      )}
      {level === 5 && (
        <label>
          Last squat set · kg (0 for bodyweight)
          <input
            type="number"
            min="0"
            max="10000"
            step="any"
            value={kg}
            onChange={(e) =>
              setKg(Math.min(10000, Math.max(0, Number(e.target.value) || 0)))
            }
          />
        </label>
      )}
      <ul>
        {prescription(level, kg).map((r, i) => (
          <li key={i}>
            {r.exercise.name} · {r.count} × {r.value}
            {r.exercise.unit === "sec" ? " s" : ""}
            {r.exercise.id === "conditioning-slide" ? " / side" : ""}
            {r.weight > 0 ? " · " + r.weight + " kg" : ""}
          </li>
        ))}
      </ul>
      <button
        className="primary"
        onClick={() => start(levelSession(level, kg))}
      >
        Start level {level}
      </button>
    </section>
  );
}
