import React, { useState, useRef, useEffect } from "react";
import { X } from "lucide-react";
import { metrics } from "./labels";
import { formatText } from "./format";
import {
  uid,
  type Exercise,
  type Rule,
  type Program,
  type Store,
  type Template,
  type Metric,
} from "./core";
export function NumberInput({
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
export function Modal({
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
export function ExerciseForm({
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
export function ProgramForm({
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
export function RuleForm({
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
