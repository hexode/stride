import { SetTimer } from "./SetTimer";
import { useState } from "react";
import { Check, ChevronRight, Undo2 } from "lucide-react";
import { Movement } from "./Movement";
import { LevelControl } from "./LevelControl";
import { firstUnfinished, trackOf, changePrescription } from "./liveWorkout";
import { tracks, keys, type Track, type Plan } from "./tracks";
import type { Session } from "./core";

export function ActiveWorkout({
  session,
  plan,
  update,
  finish,
}: {
  session: Session;
  plan: Plan;
  update: (s: Session, p: Plan) => void;
  finish: () => void;
}) {
  const available = keys.filter((k) =>
    session.items.some((i) => trackOf(i) === k),
  );
  const key =
    (session.focusTrack && available.includes(session.focusTrack)
      ? session.focusTrack
      : firstUnfinished(session)) ??
    available.at(-1) ??
    "squat";
  function select(k: Track) {
    update({ ...session, focusTrack: k }, plan);
  }
  const [undo, setUndo] = useState<{
    items: Session["items"];
    plan: Plan;
    key: Track;
  } | null>(null);
  const items = session.items.filter((i) => trackOf(i) === key);
  const pending = items.find((i) => i.sets.some((s) => !s.done)),
    item = pending ?? items.at(-1);
  if (!item) return null;
  const sets = items.flatMap((i) => i.sets);
  const done = sets.filter((s) => s.done).length;
  const set = pending?.sets.find((s) => !s.done);
  const setting = plan[key];
  function commit(next: Session, p = plan) {
    setUndo({ items: session.items, plan, key });
    update({ ...next, focusTrack: next.focusTrack ?? key }, p);
  }
  function adjust(level: number, weight: number) {
    const settings = { level, weight };
    commit(
      { ...changePrescription(session, key, settings), focusTrack: key },
      {
        ...plan,
        [key]: settings,
      },
    );
  }
  function log() {
    if (!pending || !set) return;
    const next = {
      ...session,
      items: session.items.map((i) =>
        i !== pending
          ? i
          : {
              ...i,
              sets: i.sets.map((s) => (s === set ? { ...s, done: true } : s)),
            },
      ),
    };
    if (
      !next.items.some((i) => trackOf(i) === key && i.sets.some((s) => !s.done))
    )
      commit({ ...next, focusTrack: firstUnfinished(next, key) ?? key });
    else commit({ ...next, focusTrack: key });
  }
  const step = tracks[key].steps[setting.level - 1],
    next = firstUnfinished(session, key);
  return (
    <section className="active-workout panel">
      <div className="exercise-jump">
        <span>
          Exercise {available.indexOf(key) + 1} / {available.length}
        </span>
        <select
          aria-label="Jump to exercise"
          value={key}
          onChange={(e) => select(e.target.value as Track)}
        >
          {available.map((k) => (
            <option key={k} value={k}>
              {tracks[k].name}
            </option>
          ))}
        </select>
      </div>
      <div className="exercise-title">
        <h2>{item.exercise.name}</h2>
        <LevelControl
          track={key}
          level={setting.level}
          change={(l) => adjust(l, setting.weight)}
        />
      </div>
      <Movement key={item.exercise.id} exercise={item.exercise} />
      <div className="set-target">
        <div>
          <small>
            {set ? "Set " + (done + 1) + " of " + sets.length : "Sets complete"}
          </small>
          <strong>
            {set ? (
              <>
                {set.value} {item.exercise.unit}
                {key === "lunge" ? " / leg" : key === "slide" ? " / side" : ""}
                {set.weight > 0 ? " · " + set.weight + " kg" : ""}
              </>
            ) : (
              done + " / " + sets.length
            )}
          </strong>
        </div>
        {set && item.exercise.unit === "sec" && (
          <SetTimer
            key={[item.id, done, set.value].join("-")}
            seconds={set.value}
          />
        )}
        {((key === "squat" && step >= 5) || step === 9) && (
          <label>
            Added kg
            <input
              aria-label="Added kg"
              type="number"
              min="0"
              max="10000"
              step="any"
              value={setting.weight || ""}
              placeholder="0"
              onChange={(e) => {
                const w = e.target.valueAsNumber;
                adjust(
                  setting.level,
                  Number.isFinite(w) ? Math.min(10000, Math.max(0, w)) : 0,
                );
              }}
            />
          </label>
        )}
      </div>
      <button
        className="primary log-set"
        onClick={set ? log : next ? () => select(next) : finish}
      >
        {set ? (
          <>
            <Check />
            Complete set
          </>
        ) : next ? (
          <>
            <ChevronRight />
            Next exercise
          </>
        ) : (
          "Finish workout"
        )}
      </button>
      <div className="exercise-foot">
        <details>
          <summary>Technique</summary>
          <p>{item.exercise.instruction}</p>
        </details>
        {undo && (
          <button
            onClick={() => {
              update(
                { ...session, items: undo.items, focusTrack: undo.key },
                undo.plan,
              );

              setUndo(null);
            }}
          >
            <Undo2 size={16} /> Undo
          </button>
        )}
      </div>
    </section>
  );
}
