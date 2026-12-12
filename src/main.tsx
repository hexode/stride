import { Foundation } from "./Foundation";
import { Movement } from "./Movement";
import { initialPlan, isFoundation, foundationSession } from "./conditioning";
import { formatText } from "./format.ts";
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { get, set } from "idb-keyval";
import {
  Dumbbell,
  ChartNoAxesCombined,
  CalendarDays,
  Settings,
  BookOpen,
  Check,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { useRegisterSW } from "virtual:pwa-register/react";
import {
  uid,
  createSession,
  completed,
  measure,
  finishSession,
  unlock,
  ruleValue,
  applyRule,
  undoRule,
  validStore,
  type Store,
  type Exercise,
  type Template,
  type Session,
  type Rule,
  type Program,
  type Metric,
} from "./core";
import { seed, migrate, normalizeBuiltinContent } from "./seed";
import { validBackup } from "./logic.mjs";
import "./style.css";
import { SaveQueue } from "./persistence";
import { restoreBackup } from "./backup";
const formatDate = (n: number) =>
  new Date(n).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const metrics: Record<Metric, string> = {
  sets: "Sets",
  reps: "Repetitions",
  seconds: "Seconds",
  volume: "Volume, kg × reps",
};
const builtinHelp = new Map(seed().exercises.map((e) => [e.id, e]));
const label = (e: Exercise) => (e.unit === "sec" ? "Seconds" : "Repetitions");
function App() {
  const [data, rawPut] = useState<Store | null>(null),
    [tab, setTab] = useState("Workout"),
    [error, setError] = useState(""),
    [saved, setSaved] = useState(false),
    [busy, setBusy] = useState(false),
    [now, clock] = useState(Date.now());
  const [picker, setPicker] = useState(false),
    [editing, setEditing] = useState<Template | null>(null),
    [programs, setPrograms] = useState(false),
    [ruleEditor, setRuleEditor] = useState<Program | null>(null),
    [ending, setEnding] = useState(false),
    [exerciseForm, setExerciseForm] = useState(false),
    [search, setSearch] = useState(""),
    [selectedExercise, selectExercise] = useState(""),
    [metric, setMetric] = useState<Metric>("volume");
  const queue = useRef(new SaveQueue((value) => set("stride-v2", value)));
  const [blocked, setBlocked] = useState(false);
  function put(value: Store | ((s: Store | null) => Store | null)) {
    rawPut((current) => {
      const next = typeof value === "function" ? value(current) : value;
      if (next && !validStore(next)) {
        queueMicrotask(() =>
          setError(
            "The change contains invalid data or exceeds the limits. No data was changed.",
          ),
        );
        return current;
      }
      return next;
    });
  }
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  useEffect(() => {
    let release: (() => void) | undefined,
      disposed = false;
    async function load() {
      const v2 = await get("stride-v2");
      let d: Store;
      if (v2 !== undefined) {
        if (!validStore(v2))
          throw Error("Could not read the data. It has not been overwritten.");
        d = normalizeBuiltinContent(v2);
      } else {
        const v1 = await get("stride-v1");
        if (v1 !== undefined && !validBackup(v1))
          throw Error(
            "Could not read the legacy log. It has not been overwritten.",
          );
        d = v1 ? migrate(v1) : seed();
        if (!validStore(d))
          throw Error(
            "Could not migrate the legacy data. The original log is preserved.",
          );
        await set("stride-v2", d);
      }
      if (!disposed) put(unlock(d));
    }
    if (!navigator.locks) {
      setError(
        "This browser does not support safe local storage. Use a current version of Safari, Chrome, or Firefox.",
      );
      return;
    }
    navigator.locks
      .request("stride-writer", { ifAvailable: true }, async (lock) => {
        if (!lock) {
          if (!disposed) setBlocked(true);
          return;
        }
        await new Promise<void>((resolve) => {
          release = resolve;
          if (disposed) {
            resolve();
            return;
          }
          load().catch((e) => setError(e.message));
        });
      })
      .catch((e) => setError(e.message));
    return () => {
      disposed = true;
      release?.();
    };
  }, []);
  useEffect(() => {
    if (!data) return;
    setSaved(false);
    queue.current
      .save(data)
      .then((latest) => {
        if (latest) setSaved(true);
      })
      .catch(() =>
        setError("Save failed. Keep the app open and export a backup."),
      );
  }, [data]);
  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (!saved && data) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [saved, data]);
  useEffect(() => {
    const t = setInterval(() => clock(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (blocked)
    return (
      <main>
        <h1>{"Open in another tab"}</h1>
        <p>
          {
            "Close the other Stride tab and select Retry. Only one tab can edit the log at a time."
          }
        </p>
        <button className="primary" onClick={() => location.reload()}>
          {"Retry"}
        </button>
      </main>
    );
  if (!data)
    return (
      <main>
        <p>{error || "Loading…"}</p>
      </main>
    );
  const d = data;
  const draft = d.draft;
  const mutate = (fn: (s: Store) => Store) => put((x) => (x ? fn(x) : x));
  const editDraft = (fn: (s: Session) => Session) =>
    mutate((x) => ({ ...x, draft: x.draft ? fn(x.draft) : null }));
  const tryChange = (fn: () => Store) => {
    try {
      put(fn());
    } catch (e) {
      setError((e as Error).message);
      setPrograms(false);
    }
  };
  function start(t?: Template) {
    if (d.draft) {
      setTab("Workout");
      return;
    }
    mutate((x) => ({ ...x, draft: createSession(x, t) }));
    setTab("Workout");
  }
  function addExercise(e: Exercise) {
    if (editing) {
      setEditing({
        ...editing,
        items: [
          ...editing.items,
          {
            id: uid(),
            exerciseId: e.id,
            sets: 2,
            target: e.unit === "sec" ? 30 : 8,
            weight: 0,
          },
        ],
      });
    } else
      editDraft((s) => ({
        ...s,
        items: [
          ...s.items,
          {
            id: uid(),
            exercise: structuredClone(e),
            sets: [
              { weight: 0, value: e.unit === "sec" ? 30 : 8, done: false },
            ],
          },
        ],
      }));
    setPicker(false);
  }
  async function finish() {
    if (busy) return;
    setBusy(true);
    try {
      const next = finishSession(d);
      await queue.current.save(next);
      put(next);
      setEnding(false);
      setTab("History");
    } catch (e) {
      setError((e as Error).message);
      setEnding(false);
    } finally {
      setBusy(false);
    }
  }
  function download() {
    const next = { ...d, backupAt: Date.now() };
    const u = URL.createObjectURL(
      new Blob([JSON.stringify(next, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = u;
    a.download = `stride-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(u), 30000);
    put(next);
  }
  async function restore(f?: File) {
    if (!f) return;
    try {
      if (f.size > 20e6) throw Error("The file exceeds 20 MB.");
      const value = await restoreBackup(
        await f.text(),
        () => confirm("Replace the entire log with this backup?"),
        (value) => queue.current.save(value),
      );
      if (value) {
        put(value);
        setError("");
      }
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const navs = [
    ["Workout", Dumbbell],
    ["Exercises", BookOpen],
    ["History", CalendarDays],
    ["Progress", ChartNoAxesCombined],
    ["Settings", Settings],
  ] as const;
  const visible = d.activeProgramId
    ? d.templates.filter((t) =>
        d.programs
          .find((p) => p.id === d.activeProgramId)
          ?.templateIds.includes(t.id),
      )
    : d.templates;
  const selected = d.exercises.find((e) => e.id === selectedExercise);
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
    <div className="shell">
      <aside>
        <nav>
          {navs.map(([n, Icon]) => (
            <button
              key={n}
              className={tab === n ? "selected" : ""}
              onClick={() => setTab(n)}
            >
              <Icon size={20} />
              {n}
            </button>
          ))}
        </nav>
        <small className="save-state" role="status">
          {saved ? "Saved on this device" : "Saving…"}
        </small>
      </aside>
      <main>
        {error && (
          <div className="notice" role="alert">
            {error}
            <button onClick={() => setError("")}>{"Close"}</button>
          </div>
        )}
        {needRefresh && (
          <div className="notice">
            {"Update available"}
            <button
              onClick={async () => {
                try {
                  await queue.current.flush();
                  await updateServiceWorker(true);
                } catch {
                  setError("Save your data or export a backup first.");
                }
              }}
            >
              {"Update"}
            </button>
          </div>
        )}
        {tab === "Workout" && !draft && (
          <>
            <div className="toolbar">
              <h1>{"Workout"}</h1>
              <button className="primary" onClick={() => start()}>
                <Plus size={18} />
                {"Empty workout"}
              </button>
            </div>
            <Foundation
              history={d.sessions}
              plan={d.foundation ?? initialPlan(d.sessions)}
              change={(foundation) => mutate((x) => ({ ...x, foundation }))}
              start={() =>
                mutate((x) =>
                  x.draft
                    ? x
                    : {
                        ...x,
                        draft: foundationSession(
                          x.foundation ?? initialPlan(x.sessions),
                        ),
                      },
                )
              }
            />
            <div className="toolbar">
              <select
                aria-label={"Select program"}
                value={d.activeProgramId || ""}
                onChange={(e) =>
                  mutate((x) => ({
                    ...x,
                    activeProgramId: e.target.value || null,
                  }))
                }
              >
                <option value="">{"All templates"}</option>
                {d.programs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <button className="subtle" onClick={() => setPrograms(true)}>
                {"Programs and progression"}
              </button>
            </div>
            {d.programs
              .filter((p) => !d.activeProgramId || p.id === d.activeProgramId)
              .flatMap((p) =>
                p.rules
                  .filter((r) => r.unlockedAt && !r.appliedAt)
                  .map((r) => (
                    <div className="notice" key={r.id}>
                      <span>
                        {"Replacement available: "}
                        {d.exercises.find((e) => e.id === r.toExerciseId)?.name}
                      </span>
                      <button onClick={() => setPrograms(true)}>
                        {"View"}
                      </button>
                    </div>
                  )),
              )}
            <div className="section-title">
              <h2>{"Templates"}</h2>
              <button
                onClick={() => setEditing({ id: uid(), name: "", items: [] })}
              >
                <Plus size={18} />
                {"Create"}
              </button>
            </div>
            <div className="template-grid">
              {visible.map((t) => (
                <section className="panel" key={t.id}>
                  <h2>{t.name}</h2>
                  <p className="muted">
                    {t.items.length}
                    {" exercises · "}
                    {t.items.reduce((n, i) => n + i.sets, 0)}
                    {" sets"}
                  </p>
                  <ul className="template-exercises">
                    {t.items.map((i) => (
                      <li key={i.id}>
                        {d.exercises.find((e) => e.id === i.exerciseId)?.name}
                        <small>
                          {i.sets} × {i.target}
                        </small>
                      </li>
                    ))}
                  </ul>
                  <div className="actions">
                    <button className="primary" onClick={() => start(t)}>
                      {"Start"}
                    </button>
                    <button
                      className="subtle"
                      onClick={() => setEditing(structuredClone(t))}
                    >
                      {"Edit"}
                    </button>
                  </div>
                </section>
              ))}
            </div>
            {!visible.length && <p className="muted">{"No templates."}</p>}
          </>
        )}
        {tab === "Workout" && draft && (
          <>
            <div className="session-bar">
              <div>
                <strong>{draft.name}</strong>
                <span>
                  {Math.max(0, Math.floor((now - draft.startedAt) / 60000))}
                  {" min · sets: "}
                  {completed(draft)} · {saved ? "saved" : "saving…"}
                </span>
              </div>
              <button className="primary" onClick={() => setEnding(true)}>
                {"Finish"}
              </button>
            </div>
            {d.restUntil > now && (
              <div className="rest">
                {"Rest: "}
                {Math.min(90, Math.ceil((d.restUntil - now) / 1000))}
                {" sec"}
                <button onClick={() => mutate((x) => ({ ...x, restUntil: 0 }))}>
                  {"Skip"}
                </button>
              </div>
            )}
            {isFoundation(draft) ? (
              <div className="workout-items">
                {draft.items.map((item) => (
                  <section className="panel" key={item.id}>
                    <h2>{item.exercise.name}</h2>
                    {item.level && <small>Level {item.level}</small>}
                    <Movement exercise={item.exercise} />
                    <Help exercise={item.exercise} />
                    {item.sets.map((set, index) => (
                      <label key={index}>
                        <input
                          type="checkbox"
                          checked={set.done}
                          onChange={() =>
                            editDraft((s) => ({
                              ...s,
                              items: s.items.map((i) =>
                                i.id !== item.id
                                  ? i
                                  : {
                                      ...i,
                                      sets: i.sets.map((v, n) =>
                                        n === index
                                          ? { ...v, done: !v.done }
                                          : v,
                                      ),
                                    },
                              ),
                            }))
                          }
                        />{" "}
                        Set {index + 1} · {set.value} {item.exercise.unit}
                        {item.exercise.id === "conditioning-slide"
                          ? " / side"
                          : ""}
                        {set.weight > 0 ? " · " + set.weight + " kg" : ""}
                      </label>
                    ))}
                  </section>
                ))}
              </div>
            ) : (
              <>
                <div className="workout-items">
                  {draft.items.map((i, index) => {
                    const previousSession = [...d.sessions]
                      .reverse()
                      .find((s) =>
                        s.items.some(
                          (p) =>
                            p.exercise.id === i.exercise.id &&
                            p.sets.some((x) => x.done),
                        ),
                      );
                    const previous = previousSession
                      ? {
                          sets: previousSession.items
                            .filter((p) => p.exercise.id === i.exercise.id)
                            .flatMap((p) => p.sets),
                        }
                      : undefined;
                    return (
                      <section className="panel" key={i.id}>
                        <div className="section-title">
                          <h2>{i.exercise.name}</h2>
                          <button
                            aria-label={formatText(
                              "Remove exercise {0}",
                              index + 1,
                            )}
                            onClick={() => {
                              if (
                                !i.sets.some((s) => s.done) ||
                                confirm(
                                  "Remove this exercise and its completed sets?",
                                )
                              )
                                editDraft((s) => ({
                                  ...s,
                                  items: s.items.filter((a) => a.id !== i.id),
                                }));
                            }}
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                        <Help exercise={i.exercise} />
                        <p className="previous">
                          {"Previous result: "}
                          {previous
                            ? previous.sets
                                .filter((x) => x.done)
                                .map((x) =>
                                  formatText(
                                    "{0} kg × {1}{2}",
                                    x.weight,
                                    x.value,
                                    i.exercise.unit === "sec" ? " sec" : "",
                                  ),
                                )
                                .join(" · ")
                            : "no records"}
                        </p>
                        <div className="set-row labels">
                          <span>{"Set"}</span>
                          <span>{"Kg"}</span>
                          <span>
                            {i.exercise.unit === "sec" ? "Sec" : "Reps"}
                          </span>
                          <span>{"Done"}</span>
                          <span />
                        </div>
                        {i.sets.map((s, si) => (
                          <div
                            className={`set-row ${s.done ? "done" : ""}`}
                            key={si}
                          >
                            <span>{si + 1}</span>
                            <NumberInput
                              aria={formatText(
                                "Weight {0}.{1}",
                                index + 1,
                                si + 1,
                              )}
                              value={s.weight}
                              min={0}
                              onValue={(v) =>
                                editDraft((w) => ({
                                  ...w,
                                  items: w.items.map((a) =>
                                    a.id === i.id
                                      ? {
                                          ...a,
                                          sets: a.sets.map((b, n) =>
                                            n === si ? { ...b, weight: v } : b,
                                          ),
                                        }
                                      : a,
                                  ),
                                }))
                              }
                            />
                            <NumberInput
                              aria={`${label(i.exercise)} ${index + 1}.${si + 1}`}
                              value={s.value}
                              min={1}
                              onValue={(v) =>
                                editDraft((w) => ({
                                  ...w,
                                  items: w.items.map((a) =>
                                    a.id === i.id
                                      ? {
                                          ...a,
                                          sets: a.sets.map((b, n) =>
                                            n === si ? { ...b, value: v } : b,
                                          ),
                                        }
                                      : a,
                                  ),
                                }))
                              }
                            />
                            <button
                              aria-label={formatText(
                                "Set {0}.{1} completed",
                                index + 1,
                                si + 1,
                              )}
                              aria-pressed={s.done}
                              onClick={() =>
                                mutate((x) => ({
                                  ...x,
                                  restUntil: !s.done
                                    ? Date.now() + 90000
                                    : x.restUntil,
                                  draft: x.draft
                                    ? {
                                        ...x.draft,
                                        items: x.draft.items.map((a) =>
                                          a.id === i.id
                                            ? {
                                                ...a,
                                                sets: a.sets.map((b, n) =>
                                                  n === si
                                                    ? { ...b, done: !b.done }
                                                    : b,
                                                ),
                                              }
                                            : a,
                                        ),
                                      }
                                    : null,
                                }))
                              }
                            >
                              <Check size={20} />
                            </button>
                            <button
                              aria-label={formatText(
                                "Remove set {0}.{1}",
                                index + 1,
                                si + 1,
                              )}
                              onClick={() => {
                                if (
                                  !s.done ||
                                  confirm("Remove the completed set?")
                                )
                                  editDraft((w) => ({
                                    ...w,
                                    items: w.items.map((a) =>
                                      a.id === i.id
                                        ? {
                                            ...a,
                                            sets: a.sets.filter(
                                              (_, n) => n !== si,
                                            ),
                                          }
                                        : a,
                                    ),
                                  }));
                              }}
                            >
                              <X size={15} />
                            </button>
                          </div>
                        ))}
                        <button
                          className="subtle full"
                          disabled={i.sets.length >= 100}
                          onClick={() =>
                            editDraft((w) => ({
                              ...w,
                              items: w.items.map((a) =>
                                a.id === i.id
                                  ? {
                                      ...a,
                                      sets: [
                                        ...a.sets,
                                        {
                                          weight: a.sets.at(-1)?.weight || 0,
                                          value:
                                            a.sets.at(-1)?.value ||
                                            (i.exercise.unit === "sec"
                                              ? 30
                                              : 8),
                                          done: false,
                                        },
                                      ],
                                    }
                                  : a,
                              ),
                            }))
                          }
                        >
                          {"Add set"}
                        </button>
                      </section>
                    );
                  })}
                </div>
                <button className="subtle full" onClick={() => setPicker(true)}>
                  <Plus size={18} />
                  {"Add exercise"}
                </button>
              </>
            )}
            <label>
              {"Notes"}
              <textarea
                maxLength={10000}
                value={draft.note}
                onChange={(e) =>
                  editDraft((s) => ({ ...s, note: e.target.value }))
                }
              />
            </label>
          </>
        )}
        {tab === "Exercises" && (
          <>
            <div className="toolbar">
              <h1>{"Exercises"}</h1>
              <button className="primary" onClick={() => setExerciseForm(true)}>
                {"Create"}
              </button>
            </div>
            <input
              className="full"
              placeholder={"Search exercises"}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="library">
              {d.exercises
                .filter((e) =>
                  e.name.toLowerCase().includes(search.toLowerCase()),
                )
                .map((e) => (
                  <section className="panel" key={e.id}>
                    <h2>{e.name}</h2>
                    <small>{label(e)}</small>
                    <Help exercise={e} />
                  </section>
                ))}
            </div>
          </>
        )}
        {tab === "History" && (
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
                    <summary>{"Sets"}</summary>
                    {s.items.map((i) => (
                      <p key={i.id}>
                        <strong>{i.exercise.name}</strong>{" "}
                        {i.level && <small>Level {i.level}</small>}
                        <br />
                        {i.sets
                          .filter((x) => x.done)
                          .map((x) =>
                            formatText(
                              "{0} kg × {1}{2}",
                              x.weight,
                              x.value,
                              i.exercise.unit === "sec" ? " sec" : "",
                            ),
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
        )}
        {tab === "Progress" && (
          <>
            <h1>{"Progress"}</h1>
            <div className="toolbar">
              <select
                aria-label={"Chart exercise"}
                value={selectedExercise}
                onChange={(e) => selectExercise(e.target.value)}
              >
                <option value="">{"Select an exercise"}</option>
                {d.exercises.map((e) => (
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
              <p className="hint">
                {
                  "Only completed sets count. Enter the combined weight of two kettlebells. Timed exercises are measured in seconds."
                }
              </p>
            </section>
          </>
        )}
        {tab === "Settings" && (
          <>
            <h1>{"Settings"}</h1>
            <section className="panel">
              <h2>{"Backups"}</h2>
              <p className="muted">
                {
                  "Data is stored on this device. There is no automatic synchronization."
                }
              </p>
              <button className="primary" onClick={download}>
                {"Export JSON"}
              </button>
              <label className="import">
                {"Import JSON"}
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => {
                    restore(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
              <p className="hint">
                {"Last export: "}
                {d.backupAt ? formatDate(d.backupAt) : "not created yet"}
              </p>
            </section>
            <section className="panel">
              <h2>{"Installation"}</h2>
              <p>
                {
                  "On iPhone: Safari → Share → Add to Home Screen. The app is available offline after the first load."
                }
              </p>
            </section>
          </>
        )}
      </main>
      <div className="mobile-nav">
        {navs.map(([n, Icon]) => (
          <button
            key={n}
            className={tab === n ? "selected" : ""}
            onClick={() => setTab(n)}
          >
            <Icon size={20} />
            <span>{n}</span>
          </button>
        ))}
      </div>
      {ending && draft && (
        <Modal
          title={"Finish workout?"}
          close={() => !busy && setEnding(false)}
        >
          {completed(draft) ? (
            <>
              <p>
                {"Save completed sets: "}
                {completed(draft)}
                {"? Unchecked sets are excluded."}
              </p>
              <button className="primary full" disabled={busy} onClick={finish}>
                {busy ? "Saving…" : "Save workout"}
              </button>
            </>
          ) : (
            <>
              <p>
                {
                  "No sets are marked as completed. Return to the workout and check a completed set."
                }
              </p>
              <button
                className="danger full"
                onClick={() => {
                  mutate((x) => ({ ...x, draft: null, restUntil: 0 }));
                  setEnding(false);
                }}
              >
                {"Finish without saving"}
              </button>
            </>
          )}
          <button
            className="subtle full"
            disabled={busy}
            onClick={() => setEnding(false)}
          >
            {"Return to workout"}
          </button>
        </Modal>
      )}
      {editing && (
        <Modal
          title={
            d.templates.some((t) => t.id === editing.id)
              ? "Edit template"
              : "New template"
          }
          close={() => setEditing(null)}
        >
          <label>
            {"Name"}
            <input
              maxLength={200}
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
            />
          </label>
          {editing.items.map((i, index) => (
            <div className="editor-item" key={i.id}>
              <strong>
                {d.exercises.find((e) => e.id === i.exerciseId)?.name}
              </strong>
              <div className="editor-numbers">
                <label>
                  {"Sets"}
                  <NumberInput
                    integer
                    value={i.sets}
                    min={1}
                    max={100}
                    onValue={(v) =>
                      setEditing({
                        ...editing,
                        items: editing.items.map((a) =>
                          a.id === i.id ? { ...a, sets: Math.round(v) } : a,
                        ),
                      })
                    }
                  />
                </label>
                <label>
                  {"Reps / sec"}
                  <NumberInput
                    value={i.target}
                    min={1}
                    onValue={(v) =>
                      setEditing({
                        ...editing,
                        items: editing.items.map((a) =>
                          a.id === i.id ? { ...a, target: v } : a,
                        ),
                      })
                    }
                  />
                </label>
                <label>
                  {"Kg"}
                  <NumberInput
                    value={i.weight}
                    min={0}
                    onValue={(v) =>
                      setEditing({
                        ...editing,
                        items: editing.items.map((a) =>
                          a.id === i.id ? { ...a, weight: v } : a,
                        ),
                      })
                    }
                  />
                </label>
              </div>
              <div className="actions">
                <button
                  disabled={index === 0}
                  onClick={() => {
                    const a = [...editing.items];
                    [a[index - 1], a[index]] = [a[index], a[index - 1]];
                    setEditing({ ...editing, items: a });
                  }}
                >
                  {"Move up"}
                </button>
                <button
                  onClick={() =>
                    setEditing({
                      ...editing,
                      items: editing.items.filter((a) => a.id !== i.id),
                    })
                  }
                >
                  {"Remove"}
                </button>
              </div>
            </div>
          ))}
          <button className="subtle full" onClick={() => setPicker(true)}>
            {"Add exercise"}
          </button>
          <button
            className="primary full"
            disabled={!editing.name.trim() || !editing.items.length}
            onClick={() => {
              mutate((x) => ({
                ...x,
                templates: x.templates.some((t) => t.id === editing.id)
                  ? x.templates.map((t) => (t.id === editing.id ? editing : t))
                  : [...x.templates, editing],
              }));
              setEditing(null);
            }}
          >
            {"Save template"}
          </button>
        </Modal>
      )}
      {picker && (
        <Modal title={"Add exercise"} close={() => setPicker(false)}>
          <input
            className="full"
            placeholder={"Search"}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="pick-list">
            {d.exercises
              .filter((e) =>
                e.name.toLowerCase().includes(search.toLowerCase()),
              )
              .map((e) => (
                <button key={e.id} onClick={() => addExercise(e)}>
                  {e.name}
                  <Plus size={18} />
                </button>
              ))}
          </div>
        </Modal>
      )}
      {exerciseForm && (
        <ExerciseForm
          close={() => setExerciseForm(false)}
          save={(e) => {
            mutate((x) => ({ ...x, exercises: [...x.exercises, e] }));
            setExerciseForm(false);
          }}
        />
      )}
      {programs && (
        <Modal
          title={"Programs and progression"}
          close={() => setPrograms(false)}
        >
          <ProgramForm
            templates={d.templates}
            save={(p) =>
              mutate((x) => ({ ...x, programs: [...x.programs, p] }))
            }
          />
          {d.programs.map((p) => (
            <section className="program-card" key={p.id}>
              <h2>{p.name}</h2>
              <p className="muted">
                {p.templateIds
                  .map((id) => d.templates.find((t) => t.id === id)?.name)
                  .join(" · ")}
              </p>
              {p.rules.map((r) => (
                <div className="rule" key={r.id}>
                  <strong>
                    {d.exercises.find((e) => e.id === r.fromExerciseId)?.name} →{" "}
                    {d.exercises.find((e) => e.id === r.toExerciseId)?.name}
                  </strong>
                  <p>
                    {metrics[r.metric]}
                    {" over "}
                    {r.days}
                    {" days: "}
                    {ruleValue(d, r).toLocaleString("en-GB")} / {r.threshold}
                  </p>
                  <p className="hint">
                    {"Replacement: "}
                    {r.sets} × {r.target}, {r.weight}
                    {" kg. Applies to future template starts only."}
                  </p>
                  {r.appliedAt ? (
                    <button
                      onClick={() => tryChange(() => undoRule(d, p.id, r.id))}
                    >
                      {"Undo replacement"}
                    </button>
                  ) : r.unlockedAt ? (
                    <button
                      className="primary"
                      onClick={() => tryChange(() => applyRule(d, p.id, r.id))}
                    >
                      {"Apply replacement"}
                    </button>
                  ) : (
                    <small>{"Threshold not reached"}</small>
                  )}
                  <button
                    className="danger"
                    onClick={() => {
                      if (
                        confirm(
                          "Delete this rule? Any applied replacement will remain in the template.",
                        )
                      )
                        mutate((x) => ({
                          ...x,
                          programs: x.programs.map((a) =>
                            a.id === p.id
                              ? {
                                  ...a,
                                  rules: a.rules.filter((b) => b.id !== r.id),
                                }
                              : a,
                          ),
                        }));
                    }}
                  >
                    {"Delete rule"}
                  </button>
                </div>
              ))}
              <button className="subtle full" onClick={() => setRuleEditor(p)}>
                {"Add rule"}
              </button>
            </section>
          ))}
        </Modal>
      )}
      {ruleEditor && (
        <RuleForm
          program={ruleEditor}
          store={d}
          close={() => setRuleEditor(null)}
          save={(r) => {
            mutate((x) =>
              unlock({
                ...x,
                programs: x.programs.map((p) =>
                  p.id === ruleEditor.id ? { ...p, rules: [...p.rules, r] } : p,
                ),
              }),
            );
            setRuleEditor(null);
          }}
        />
      )}
    </div>
  );
}
const GobletSquat = React.lazy(() => import("./GobletSquat"));
function Help({ exercise }: { exercise: Exercise }) {
  const [open, setOpen] = useState(false);
  const e = builtinHelp.get(exercise.id) || exercise;
  return (
    <details
      className="exercise-help"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>{"Instructions"}</summary>
      {open &&
        !e.id.startsWith("conditioning-") &&
        e.name.toLowerCase() === "goblet squat" && (
          <React.Suspense fallback={null}>
            <GobletSquat />
          </React.Suspense>
        )}
      {e.instruction ? (
        <div className="instructions">
          {e.instruction.split("\n").map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </div>
      ) : (
        <p>{"No instructions provided."}</p>
      )}
      {e.helpKey === "squat" && (
        <a
          href="https://www.youtube.com/watch?v=nfX7IFK9UNI"
          target="_blank"
          rel="noreferrer"
        >
          {"Technique video · NASM"}
        </a>
      )}
    </details>
  );
}
function NumberInput({
  value,
  onValue,
  min = 0,
  max = 10000,
  aria,
  integer = false,
}: {
  value: number;
  onValue: (n: number) => void;
  min?: number;
  max?: number;
  aria?: string;
  integer?: boolean;
}) {
  const [raw, setRaw] = useState(String(value)),
    [warning, setWarning] = useState("");
  useEffect(() => setRaw(String(value)), [value]);
  const valid = (s: string) =>
    s !== "" &&
    Number.isFinite(Number(s)) &&
    Number(s) >= min &&
    Number(s) <= max &&
    (!integer || Number.isInteger(Number(s)));
  return (
    <span className="number-input">
      <input
        type="number"
        inputMode={integer ? "numeric" : "decimal"}
        aria-label={aria}
        aria-invalid={!valid(raw)}
        value={raw}
        min={min}
        max={max}
        step={integer ? 1 : "any"}
        onChange={(e) => {
          setWarning("");
          setRaw(e.target.value);
          if (valid(e.target.value)) onValue(Number(e.target.value));
        }}
        onBlur={() => {
          if (!valid(raw)) {
            setWarning(
              formatText(
                "Kept {0}. Allowed: {1}–{2}{3}.",
                value,
                min,
                max,
                integer ? ", whole numbers only" : "",
              ),
            );
            setRaw(String(value));
          }
        }}
      />
      {warning && <small role="status">{warning}</small>}
    </span>
  );
}
function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    return () => ref.current?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      className="modal"
    >
      <div className="toolbar">
        <h2>{title}</h2>
        <button aria-label={"Close dialog"} onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function ExerciseForm({
  close,
  save,
}: {
  close: () => void;
  save: (e: Exercise) => void;
}) {
  const [name, N] = useState(""),
    [unit, U] = useState<"reps" | "sec">("reps"),
    [instruction, I] = useState("");
  return (
    <Modal title={"New exercise"} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim())
            save({ id: uid(), name: name.trim(), unit, instruction });
        }}
      >
        <label>
          {"Name"}
          <input
            required
            maxLength={200}
            value={name}
            onChange={(e) => N(e.target.value)}
          />
        </label>
        <label>
          {"Measurement"}
          <select
            value={unit}
            onChange={(e) => U(e.target.value as "reps" | "sec")}
          >
            <option value="reps">{"Weight and repetitions"}</option>
            <option value="sec">{"Weight and seconds"}</option>
          </select>
        </label>
        <label>
          {"Instructions"}
          <textarea
            maxLength={10000}
            value={instruction}
            onChange={(e) => I(e.target.value)}
          />
        </label>
        <button className="primary full">{"Create exercise"}</button>
      </form>
    </Modal>
  );
}
function ProgramForm({
  templates,
  save,
}: {
  templates: Template[];
  save: (p: Program) => void;
}) {
  const [name, N] = useState(""),
    [ids, I] = useState<string[]>([]);
  return (
    <details>
      <summary>{"Create program"}</summary>
      <label>
        {"Program name"}
        <input
          maxLength={200}
          value={name}
          onChange={(e) => N(e.target.value)}
        />
      </label>
      {templates.map((t) => (
        <label className="checkbox" key={t.id}>
          <input
            type="checkbox"
            checked={ids.includes(t.id)}
            onChange={(e) =>
              I(
                e.target.checked
                  ? [...ids, t.id]
                  : ids.filter((id) => id !== t.id),
              )
            }
          />
          {t.name}
        </label>
      ))}
      <button
        className="primary"
        disabled={!name.trim() || !ids.length}
        onClick={() => {
          save({ id: uid(), name: name.trim(), templateIds: ids, rules: [] });
          N("");
          I([]);
        }}
      >
        {"Create program"}
      </button>
    </details>
  );
}
function RuleForm({
  program,
  store,
  close,
  save,
}: {
  program: Program;
  store: Store;
  close: () => void;
  save: (r: Rule) => void;
}) {
  const templates = store.templates.filter((t) =>
    program.templateIds.includes(t.id),
  );
  const [tid, T] = useState(templates[0]?.id || ""),
    [iid, I] = useState(""),
    [to, To] = useState(""),
    [metric, M] = useState<Metric>("sets"),
    [days, D] = useState(14),
    [threshold, Th] = useState(3),
    [sets, S] = useState(2),
    [target, V] = useState(8),
    [weight, W] = useState(0);
  const t = templates.find((t) => t.id === tid);
  const i = t?.items.find((i) => i.id === iid);
  const e = store.exercises.find((e) => e.id === i?.exerciseId);
  return (
    <Modal title={"Replacement rule"} close={close}>
      <label>
        {"Template"}
        <select
          value={tid}
          onChange={(e) => {
            T(e.target.value);
            I("");
            M("sets");
          }}
        >
          {templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        {"Source exercise"}
        <select
          value={iid}
          onChange={(e) => {
            I(e.target.value);
            M("sets");
            To("");
          }}
        >
          <option value="">{"Select"}</option>
          {t?.items.map((i) => (
            <option value={i.id} key={i.id}>
              {store.exercises.find((e) => e.id === i.exerciseId)?.name}
            </option>
          ))}
        </select>
      </label>
      <div className="editor-numbers">
        <label>
          {"Days"}
          <NumberInput
            integer
            value={days}
            min={1}
            max={3650}
            onValue={(v) => D(Math.round(v))}
          />
        </label>
        <label>
          {"Threshold"}
          <NumberInput value={threshold} min={1} onValue={Th} />
        </label>
      </div>
      <label>
        {"Metric"}
        <select value={metric} onChange={(e) => M(e.target.value as Metric)}>
          {(e?.unit === "sec"
            ? ["sets", "seconds"]
            : ["sets", "reps", "volume"]
          ).map((m) => (
            <option key={m} value={m}>
              {metrics[m as Metric]}
            </option>
          ))}
        </select>
      </label>
      <label>
        {"Replacement exercise"}
        <select value={to} onChange={(e) => To(e.target.value)}>
          <option value="">{"Select"}</option>
          {store.exercises
            .filter((x) => x.id !== i?.exerciseId)
            .map((e) => (
              <option value={e.id} key={e.id}>
                {e.name}
              </option>
            ))}
        </select>
      </label>
      <p>{"Starting values for the replacement:"}</p>
      <div className="editor-numbers">
        <label>
          {"Sets"}
          <NumberInput
            integer
            value={sets}
            min={1}
            max={100}
            onValue={(v) => S(Math.round(v))}
          />
        </label>
        <label>
          {store.exercises.find((e) => e.id === to)?.unit === "sec"
            ? "Seconds"
            : "Repetitions"}
          <NumberInput value={target} min={1} onValue={V} />
        </label>
        <label>
          {"Kg"}
          <NumberInput value={weight} min={0} onValue={W} />
        </label>
      </div>
      <p className="hint">
        {"Apply the replacement manually after reaching the threshold."}
      </p>
      <button
        className="primary full"
        disabled={!i || !to}
        onClick={() =>
          i &&
          save({
            id: uid(),
            templateId: tid,
            itemId: i.id,
            fromExerciseId: i.exerciseId,
            toExerciseId: to,
            metric,
            days,
            threshold,
            sets,
            target,
            weight,
          })
        }
      >
        {"Save rule"}
      </button>
    </Modal>
  );
}
createRoot(document.getElementById("root")!).render(
  new URLSearchParams(location.search).get("exercise") === "goblet-squat" ? (
    <main style={{ maxWidth: 640, margin: "auto", padding: 20 }}>
      <h1>Goblet Squat</h1>
      <React.Suspense fallback={null}>
        <GobletSquat />
      </React.Suspense>
      <a href="./">Workout</a>
    </main>
  ) : (
    <App />
  ),
);
