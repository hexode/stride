import { completed, type Store } from "./core";
import { formatDate } from "./labels";
export function HistoryScreen({ d }: { d: Store }) {
  return (
    <>
      <h1>{"History"}</h1>
      {!d.sessions.length && (
        <p className="muted">{"No completed workouts."}</p>
      )}
      <div className="history">
        {[...d.sessions].reverse().map((s) => (
          <section className="panel" key={s.id}>
            <div className="section-title">
              <h2>{s.name}</h2>
              <small>{formatDate(s.endedAt!)}</small>
            </div>
            <p className="muted">
              {Math.round((s.endedAt! - s.startedAt) / 60000)}
              {" min · sets: "}
              {completed(s)}
            </p>
            <details>
              <summary>Exercise log</summary>
              {s.items
                .filter((i) => i.sets.some((set) => set.done))
                .map((i) => (
                  <p key={i.id}>
                    <strong>{i.exercise.name}</strong>{" "}
                    {i.level && <small>Level {i.level}</small>}
                    <br />
                    {i.sets
                      .filter((x) => x.done)
                      .map(
                        (x) =>
                          (x.weight ? x.weight + " kg × " : "") +
                          x.value +
                          " " +
                          i.exercise.unit +
                          (i.exercise.id === "conditioning-lunge"
                            ? " / leg"
                            : ""),
                      )
                      .join(" · ") || "Not completed"}
                  </p>
                ))}
            </details>
            {s.note && <p className="note">{s.note}</p>}
          </section>
        ))}
      </div>
    </>
  );
}
