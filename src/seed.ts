import { t as translate } from "./i18n.ts";
import { program, phases } from "./program.ts";
import { instructions } from "./instructions.ts";
import {
  newStore,
  uid,
  type Store,
  type Exercise,
  type Session,
} from "./core.ts";
const legacyId = (e: any) => `legacy:${e.id}:${e.name}:${e.detail}`;
function convertExercise(e: any): Exercise {
  const h = instructions[e.id];
  let steps = h ? [...h.steps] : [];
  if (e.id === "squat") {
    if (e.detail.includes(translate("chair")))
      steps[2] = translate(
        "Stand up without jerking. Keep your knees aligned with your toes.",
      );
    else {
      steps[0] = translate(
        "Stand about shoulder-width apart with your toes slightly turned out. Hold the kettlebell with both hands at your chest.",
      );
      steps[1] = translate(
        "Bend your knees and hips while keeping your whole foot on the floor. Lower through a controlled range of motion.",
      );
      steps[2] = translate(
        "Stand up without jerking. Keep your knees aligned with your toes.",
      );
    }
  }
  if (e.id === "deadlift")
    steps[0] = e.name.includes("Elevated")
      ? translate(
          "Place the kettlebell on a stable raised surface between your feet.",
        )
      : translate("Place the kettlebell on the floor between your feet.");
  if (e.id === "split") {
    steps[0] =
      translate(
        "Use a split stance with one foot forward and the rear heel raised.",
      ) +
      (e.name.includes("Supported")
        ? translate(" Hold a stable support with one hand.")
        : "");
    steps[2] =
      translate(
        "Stand up without moving your feet. Switch legs after the set.",
      ) +
      (e.name.includes("Front Rack")
        ? translate(" Hold the kettlebell at your shoulder.")
        : "");
  }
  const name = e.name.includes("Heavy")
    ? translate("Heavy kettlebell squat")
    : e.detail || e.name;
  return {
    id: legacyId(e),
    name,
    unit: e.unit,
    instruction: h ? [...steps, h.count, h.cue].join("\n") : "",
    helpKey: e.id,
  };
}
export function seed(): Store {
  const d = newStore();
  for (const [pi, groups] of program.entries()) {
    for (const [ki, items] of groups.entries()) {
      for (const e of items) {
        const ex = convertExercise(e);
        if (!d.exercises.some((x) => x.id === ex.id)) d.exercises.push(ex);
      }
      d.templates.push({
        id: `legacy-template-${pi}-${ki}`,
        name: translate("Kettlebells {0} · {1}", ki ? "B" : "A", phases[pi]),
        items: items.map((e) => ({
          id: uid(),
          exerciseId: legacyId(e),
          sets: e.sets,
          target: e.min,
          weight: 0,
        })),
      });
    }
  }
  d.programs = [
    {
      id: "kettlebells",
      name: translate("Kettlebells"),
      templateIds: d.templates.map((t) => t.id),
      rules: [],
    },
  ];
  return d;
}
export function migrate(old: any): Store {
  const d = seed();
  const convert = (s: any, done: boolean): Session => ({
    id: s.id,
    name: translate("Workout {0}", s.kind ? "B" : "A"),
    templateId: `legacy-template-${s.phase}-${s.kind}`,
    startedAt: s.start,
    endedAt: done ? s.start + s.duration * 1000 : null,
    note: [
      s.note,
      translate(
        "RPE: {0}; discomfort: {1}; next morning: {2}",
        s.rpe,
        s.pain,
        s.morning || translate("not recorded"),
      ),
    ]
      .filter(Boolean)
      .join("\n"),
    items: s.exercises.map((e: any) => {
      const ex = convertExercise(e);
      if (!d.exercises.some((x) => x.id === ex.id)) d.exercises.push(ex);
      return {
        id: uid(),
        exercise: ex,
        sets: e.logs.map((l: any) => ({
          weight: l.weight,
          value: l.reps,
          done: l.done,
        })),
      };
    }),
  });
  d.sessions = old.history.map((s: any) => convert(s, true));
  d.draft = old.active ? convert(old.active, false) : null;
  d.backupAt = old.backup;
  return d;
}
