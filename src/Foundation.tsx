import { useState } from "react";
import { tracks, keys, type Plan, type Track } from "./tracks";
import { routine, ready } from "./conditioning";
import { LevelControl } from "./LevelControl";
import { Movement } from "./Movement";
import type { Session } from "./core";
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
  const [open, setOpen] = useState<Track | null>(null);
  return (
    <section className="panel foundation-plan">
      <header>
        <div>
          <h2>Foundation</h2>
        </div>
        <button className="primary" onClick={start}>
          Start workout
        </button>
      </header>
      {keys.map((k) => {
        const setting = plan[k],
          rows = routine(k, setting),
          step = tracks[k].steps[setting.level - 1];
        const adjust = (level: number, weight: number) =>
          change({ ...plan, [k]: { level, weight } });
        return (
          <div className="plan-row" key={k}>
            <button
              className="plan-toggle"
              onClick={() => setOpen(open === k ? null : k)}
              aria-expanded={open === k}
            >
              <strong>{tracks[k].name}</strong>
              <span>
                Level {setting.level}　{open === k ? "−" : "›"}
              </span>
            </button>
            {open === k && (
              <div className="plan-edit">
                <LevelControl
                  track={k}
                  level={setting.level}
                  change={(n) => adjust(n, setting.weight)}
                />
                {((k === "squat" && step >= 5) || step === 9) && (
                  <label>
                    Added kg
                    <input
                      type="number"
                      min={0}
                      max={10000}
                      value={setting.weight || ""}
                      placeholder="0"
                      onChange={(e) =>
                        adjust(
                          setting.level,
                          Math.min(
                            10000,
                            Math.max(0, Number(e.target.value) || 0),
                          ),
                        )
                      }
                    />
                  </label>
                )}
                {rows.map((r) => (
                  <div key={r.exercise.id}>
                    <p>
                      {r.exercise.name} · {r.count} × {r.value}{" "}
                      {r.exercise.unit}
                      {k === "lunge"
                        ? " / leg"
                        : k === "slide"
                          ? " / side"
                          : ""}
                    </p>
                    <Movement exercise={r.exercise} />
                  </div>
                ))}
                {ready(history, k, setting.level) && (
                  <button
                    onClick={() => adjust(setting.level + 1, setting.weight)}
                  >
                    Try level {setting.level + 1}
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
