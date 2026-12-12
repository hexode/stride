import { useState } from "react";
import { tracks, keys, type Plan, type Track } from "./tracks";
import { routine, ready } from "./conditioning";
import type { Session } from "./core";
import { Movement } from "./Movement";
export function Foundation({
  plan,
  history,
  change,
  start,
}: {
  plan: Plan;
  history: Session[];
  change: (p: Plan) => void;
  start: () => void;
}) {
  const [preview, setPreview] = useState<Track | null>(null);
  return (
    <section className="panel">
      <div className="toolbar">
        <h2>Foundation</h2>
        <button className="primary" onClick={start}>
          Start workout
        </button>
      </div>
      {keys.map((k) => {
        const { level, weight } = plan[k];
        const rows = routine(k, plan[k]);
        const step = tracks[k].steps[level - 1];
        const update = (l: number, w: number) =>
          change({ ...plan, [k]: { level: l, weight: w } });
        return (
          <div
            key={k}
            style={{ padding: "10px 0", borderTop: "1px solid #353942" }}
          >
            <div className="toolbar">
              <strong>{tracks[k].name}</strong>
              <select
                aria-label={tracks[k].name + " level"}
                value={level}
                onChange={(e) => update(Number(e.target.value), weight)}
              >
                {tracks[k].steps.map((_, i) => (
                  <option key={i} value={i + 1}>
                    Level {i + 1}
                  </option>
                ))}
              </select>
            </div>
            {((k === "squat" && step >= 5) || step === 9) && (
              <label>
                Added kg
                <input
                  type="number"
                  min="0"
                  max="10000"
                  value={weight}
                  onChange={(e) =>
                    update(
                      level,
                      Math.min(10000, Math.max(0, Number(e.target.value) || 0)),
                    )
                  }
                />
              </label>
            )}
            {rows.map((r) => (
              <p key={r.exercise.id}>
                {r.exercise.name} · {r.count} × {r.value}
                {k === "plank" ? " s" : k === "slide" ? " / side" : ""}
                {r.weight ? " · " + r.weight + " kg" : ""}
              </p>
            ))}
            <button onClick={() => setPreview(preview === k ? null : k)}>
              {preview === k ? "Hide movement" : "Show movement"}
            </button>
            {preview === k &&
              rows.map((r) => (
                <Movement key={r.exercise.id} exercise={r.exercise} />
              ))}
            {ready(history, k, level) && (
              <button onClick={() => update(level + 1, weight)}>
                Try level {level + 1}
              </button>
            )}
          </div>
        );
      })}
    </section>
  );
}
