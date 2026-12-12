import { useState } from "react";
import { measure, type Store, type Metric } from "./core";
import { formatDate, metrics } from "./labels";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
export function ProgressScreen({ d }: { d: Store }) {
  const [selectedExercise, selectExercise] = useState(
    d.sessions.flatMap((s) => s.items).find((i) => i.sets.some((x) => x.done))
      ?.exercise.id ?? "",
  );
  const [metric, setMetric] = useState<Metric>("sets");
  const chartExercises = Array.from(
    new Map(
      [
        ...d.sessions.flatMap((s) =>
          s.items
            .filter((i) => i.sets.some((set) => set.done))
            .map((i) => i.exercise),
        ),
        ...d.exercises,
      ].map((e) => [e.id, e]),
    ).values(),
  );
  const selected = chartExercises.find((e) => e.id === selectedExercise);
  const effectiveMetric =
    selected?.unit === "sec" && metric !== "sets"
      ? "seconds"
      : selected?.unit === "reps" && metric === "seconds"
        ? "reps"
        : metric;
  const points = d.sessions
    .filter((s) =>
      s.items.some(
        (i) => i.exercise.id === selectedExercise && i.sets.some((x) => x.done),
      ),
    )
    .map((s) => ({
      date: formatDate(s.endedAt!),
      value: measure(s, effectiveMetric, selectedExercise),
    }));
  return (
    <>
      <h1>{"Progress"}</h1>
      <div className="toolbar">
        <select
          aria-label={"Chart exercise"}
          value={selectedExercise}
          onChange={(e) => selectExercise(e.target.value)}
        >
          <option value="">{"Select an exercise"}</option>
          {chartExercises.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
        <select
          aria-label={"Metric"}
          value={effectiveMetric}
          onChange={(e) => setMetric(e.target.value as Metric)}
        >
          {(selected?.unit === "sec"
            ? ["sets", "seconds"]
            : ["sets", "reps", "volume"]
          ).map((m) => (
            <option value={m} key={m}>
              {metrics[m as Metric]}
            </option>
          ))}
        </select>
      </div>
      <section className="panel">
        {!points.length ? (
          <p className="muted">
            {selectedExercise
              ? "No completed sets for this exercise."
              : "Select an exercise to view its chart."}
          </p>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={points}>
              <CartesianGrid stroke="#303745" vertical={false} />
              <XAxis dataKey="date" stroke="#9aabc3" />
              <YAxis stroke="#9aabc3" />
              <Tooltip
                contentStyle={{
                  background: "#202630",
                  border: "1px solid #445",
                }}
              />
              <Line
                dataKey="value"
                name={metrics[effectiveMetric]}
                stroke="#6aa6ff"
                strokeWidth={2}
                dot
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </section>
    </>
  );
}
