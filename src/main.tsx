import { Movement } from "./Movement";
import { foundationCatalog } from "./conditioning";
import {
  NumberInput,
  Modal,
  ExerciseForm,
  ProgramForm,
  RuleForm,
} from "./WorkoutForms";
import { SettingsScreen } from "./SettingsScreen";
const ProgressScreen = React.lazy(() =>
  import("./ProgressScreen").then((m) => ({ default: m.ProgressScreen })),
);
import { HistoryScreen } from "./HistoryScreen";
import { metrics } from "./labels";
import { Foundation } from "./Foundation";
import { ActiveWorkout } from "./ActiveWorkout";
import { initialPlan, isFoundation, foundationSession } from "./conditioning";
import { formatText } from "./format.ts";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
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
const builtinHelp = new Map(seed().exercises.map((e) => [e.id, e]));
const label = (e: Exercise) => (e.unit === "sec" ? "Seconds" : "Repetitions");
function App() {
  const [data, rawPut] = useState<Store | null>(null),
    [tab, setTab] = useState("Workout"),
    [error, setError] = useState(""),
    [savedData, setSavedData] = useState<Store | null>(null),
    [busy, setBusy] = useState(false),
    [now, clock] = useState(Date.now());
  const saved = data !== null && data === savedData;
  const [picker, setPicker] = useState(false),
    [editing, setEditing] = useState<Template | null>(null),
    [programs, setPrograms] = useState(false),
    [ruleEditor, setRuleEditor] = useState<Program | null>(null),
    [ending, setEnding] = useState(false),
    [exerciseForm, setExerciseForm] = useState(false),
    [search, setSearch] = useState("");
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
  useLayoutEffect(() => {
    if (!data) return;
    queue.current
      .save(data)
      .then((latest) => {
        if (latest) setSavedData(data);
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
              <button className="subtle" onClick={() => start()}>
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
                        foundation: x.foundation ?? initialPlan(x.sessions),
                        draft: foundationSession(
                          x.foundation ?? initialPlan(x.sessions),
                        ),
                      },
                )
              }
            />
            <details className="templates-drawer">
              <summary>Workout templates</summary>{" "}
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
                          {
                            d.exercises.find((e) => e.id === r.toExerciseId)
                              ?.name
                          }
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
            </details>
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
              <button
                className="subtle"
                disabled={busy}
                onClick={() => setEnding(true)}
              >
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
              <ActiveWorkout
                key={draft.id}
                session={draft}
                plan={d.foundation ?? initialPlan([draft])}
                finish={finish}
                update={(next, foundation) =>
                  mutate((x) =>
                    x.draft?.id === next.id
                      ? { ...x, draft: next, foundation }
                      : x,
                  )
                }
              />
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
            <details className="notes-drawer">
              <summary>Workout notes</summary>{" "}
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
            </details>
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
              {[
                ...foundationCatalog,
                ...d.exercises.filter(
                  (e) =>
                    !e.id.startsWith("builtin:") ||
                    !foundationCatalog.some(
                      (f) => f.name.toLowerCase() === e.name.toLowerCase(),
                    ),
                ),
              ]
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
        {tab === "History" && <HistoryScreen d={d} />}
        {tab === "Progress" && (
          <React.Suspense fallback={<p>Loading chart…</p>}>
            <ProgressScreen d={d} />
          </React.Suspense>
        )}
        {tab === "Settings" && (
          <SettingsScreen d={d} download={download} restore={restore} />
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
      {open && e.id.startsWith("conditioning-") && <Movement exercise={e} />}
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
