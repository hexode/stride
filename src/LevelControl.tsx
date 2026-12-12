import { tracks, type Track } from "./tracks";
export function LevelControl({
  track,
  level,
  change,
}: {
  track: Track;
  level: number;
  change: (n: number) => void;
}) {
  const name = tracks[track].name;
  return (
    <div className="level-control">
      <button
        disabled={level === 1}
        aria-label={"Decrease " + name + " level"}
        onClick={() => change(level - 1)}
      >
        −
      </button>
      <select
        aria-label={name + " level"}
        value={level}
        onChange={(e) => change(+e.target.value)}
      >
        {tracks[track].steps.map((_, i) => (
          <option key={i} value={i + 1}>
            Level {i + 1}
          </option>
        ))}
      </select>
      <button
        disabled={level === tracks[track].steps.length}
        aria-label={"Increase " + name + " level"}
        onClick={() => change(level + 1)}
      >
        +
      </button>
    </div>
  );
}
