import { useState, useRef, useEffect } from "react";
import type { Exercise } from "./core";
type Point = [number, number];
// Head, shoulder, hip, knee, ankle, elbow and hand in side view.
type Pose = [Point, Point, Point, Point, Point, Point, Point];
type Demo = {
  a: Pose;
  b?: Pose;
  support?: [number, number, number, number];
  foot?: Point;
  hold?: boolean;
};
const lying: Pose = [
  [33, 75],
  [48, 81],
  [89, 82],
  [112, 57],
  [128, 86],
  [65, 82],
  [81, 85],
];
const incline: Pose = [
  [134, 25],
  [124, 34],
  [92, 53],
  [66, 69],
  [40, 86],
  [133, 47],
  [143, 59],
];
const flat: Pose = [
  [152, 45],
  [139, 51],
  [99, 63],
  [70, 75],
  [41, 86],
  [139, 69],
  [139, 87],
];
const hang: Pose = [
  [94, 32],
  [94, 42],
  [95, 62],
  [96, 77],
  [95, 91],
  [99, 25],
  [99, 10],
];
const demos: Record<string, Demo> = {
  squat: {
    a: [
      [95, 14],
      [94, 25],
      [89, 47],
      [93, 67],
      [90, 86],
      [102, 36],
      [107, 43],
    ],
    b: [
      [93, 32],
      [89, 41],
      [72, 62],
      [101, 62],
      [90, 86],
      [104, 43],
      [119, 42],
    ],
  },
  push: {
    a: incline,
    b: [
      [145, 41],
      [132, 45],
      [95, 60],
      [67, 74],
      [40, 86],
      [119, 58],
      [143, 59],
    ],
    support: [139, 60, 173, 89],
  },
  floorPush: {
    a: flat,
    b: [
      [153, 70],
      [138, 74],
      [100, 79],
      [70, 82],
      [41, 86],
      [118, 75],
      [139, 87],
    ],
  },
  plank: { a: incline, hold: true, support: [139, 60, 173, 89] },
  floorPlank: {
    a: [
      [151, 60],
      [138, 62],
      [99, 72],
      [70, 79],
      [41, 86],
      [136, 86],
      [153, 86],
    ],
    hold: true,
  },
  pull: {
    a: [
      [94, 32],
      [94, 42],
      [95, 62],
      [111, 70],
      [109, 82],
      [99, 25],
      [99, 10],
    ],
    b: [
      [102, 12],
      [96, 23],
      [96, 44],
      [115, 62],
      [109, 82],
      [82, 30],
      [99, 10],
    ],
    support: [98, 84, 125, 89],
  },
  fullPull: {
    a: hang,
    b: [
      [102, 12],
      [96, 23],
      [95, 44],
      [98, 60],
      [94, 73],
      [82, 30],
      [99, 10],
    ],
  },
  tilt: {
    a: lying,
    b: [
      [33, 75],
      [48, 81],
      [89, 79],
      [112, 57],
      [128, 86],
      [65, 82],
      [81, 85],
    ],
  },
  bridge: {
    a: lying,
    b: [
      [33, 75],
      [48, 81],
      [85, 61],
      [111, 49],
      [128, 86],
      [65, 82],
      [81, 85],
    ],
  },
  slide: {
    a: [
      [33, 75],
      [48, 81],
      [89, 82],
      [119, 83],
      [149, 86],
      [65, 82],
      [81, 85],
    ],
    b: lying,
  },
};
export function Movement({ exercise }: { exercise: Exercise }) {
  const key = exercise.id.replace(/^conditioning-/, "");
  const [playing, setPlaying] = useState(
    () => !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => { if (playing) svg.current?.unpauseAnimations(); else svg.current?.pauseAnimations(); }, [playing,key]);
  if (key === "goblet")
    return (
      <figure className="movement">
        <img
          src={
            "movements/" +
            (playing ? "goblet-squat-anatomy.webp" : "goblet-still.webp")
          }
          alt="Goblet squat side view"
        />
        <button onClick={() => setPlaying(!playing)}>
          {playing ? "Pause" : "Play"}
        </button>
        <small>
          <a href="https://github.com/Charleeh/ecorche/blob/main/ATTRIBUTION.md">
            Écorché · BodyParts3D · Z-Anatomy
          </a>{" "}
          ·{" "}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/">
            CC BY-SA 4.0
          </a>
        </small>
      </figure>
    );
  const demo = demos[key];
  if (!demo) return null;
  const { a, support } = demo,
    b = demo.b || a;
  const line = (indices: number[], color: string, width: number) => {
    const points = (pose: Pose) =>
      indices.map((i) => pose[i].join(",")).join(" ");
    return (
      <polyline
        points={points(a)}
        fill="none"
        stroke={color}
        strokeWidth={width}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {demo.b && (
          <animate
            attributeName="points"
            values={[a, b, a].map(points).join(";")}
            dur="3s"
            repeatCount="indefinite"
            calcMode="spline"
            keyTimes="0;0.5;1"
            keySplines=".45 0 .55 1;.45 0 .55 1"
          />
        )}
      </polyline>
    );
  };
  return (
    <figure className="movement">
      <svg ref={svg}
        viewBox="0 0 180 96"
        role="img"
        aria-label={exercise.name + " side view"}
      >
        <path d="M10 91H170" stroke="#aaaeb1" />
        {support && (
          <rect
            x={support[0]}
            y={support[1]}
            width={support[2] - support[0]}
            height={support[3] - support[1]}
            rx="2"
            fill="#687682"
          />
        )}
        {(key === "pull" || key === "fullPull") && (
          <path d="M81 9h34" stroke="#414953" strokeWidth="3" />
        )}
        {line([2, 3], "#b66057", 9)}
        {line([3, 4], "#75838b", 6)}
        {line([0, 1], "#88959c", 5)}
        {line([1, 2], "#576c7a", 13)}
        {line([1, 5, 6], "#95a4a9", 5)}
        {line([0, 0], "#576c7a", 13)}
      </svg>
      {demo.hold ? (
        <small>Hold position</small>
      ) : (
        <button onClick={() => setPlaying(!playing)}>
          {playing ? "Pause" : "Play"}
        </button>
      )}
    </figure>
  );
}
