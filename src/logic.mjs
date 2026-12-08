export function validBackup(d) {
  return (
    d?.version === 1 &&
    Number.isInteger(d.phase) &&
    d.phase >= 0 &&
    d.phase <= 3 &&
    typeof d.equipment === "string" &&
    Number.isFinite(d.backup) &&
    Array.isArray(d.history) &&
    d.history.length < 10000 &&
    d.history.every(validSession) &&
    (d.active === null || validSession(d.active))
  );
}
function validSession(s) {
  return (
    s &&
    typeof s.id === "string" &&
    typeof s.date === "string" &&
    Number.isFinite(Date.parse(s.date)) &&
    Number.isFinite(s.start) &&
    Number.isFinite(s.duration) &&
    Number.isInteger(s.phase) &&
    s.phase >= 0 &&
    s.phase <= 3 &&
    [0, 1].includes(s.kind) &&
    Number.isFinite(s.rpe) &&
    Number.isFinite(s.pain) &&
    ["", "good", "same", "worse"].includes(s.morning) &&
    typeof s.note === "string" &&
    Array.isArray(s.exercises) &&
    s.exercises.every(
      (e) =>
        typeof e.id === "string" &&
        typeof e.name === "string" &&
        typeof e.detail === "string" &&
        ["reps", "sec"].includes(e.unit) &&
        Array.isArray(e.logs) &&
        e.logs.every(
          (l) =>
            Number.isFinite(l.weight) &&
            l.weight >= 0 &&
            Number.isFinite(l.reps) &&
            l.reps > 0 &&
            typeof l.done === "boolean",
        ),
    )
  );
}
