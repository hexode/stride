import { useRef, useState } from "react";
import type { Exercise } from "./core";

const clips = new Set([
  "tilt",
  "slide",
  "squat",
  "goblet",
  "push",
  "floorPush",
  "lunge",
  "pull",
  "fullPull",
  "bridge",
]);
export function Movement({ exercise }: { exercise: Exercise }) {
  const key = exercise.id.replace(/^conditioning-/, "");
  const hold = key === "plank" || key === "floorPlank";
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  if (!hold && !clips.has(key)) return null;
  const path = "./movements/" + key;
  return (
    <figure className="movement">
      {hold ? (
        <img src={path + ".webp"} alt={exercise.name + " hold position"} />
      ) : (
        <video
          key={key}
          ref={video}
          aria-label={exercise.name + " demonstration"}
          poster={path + ".webp"}
          src={path + ".webm"}
          muted
          loop
          playsInline
          autoPlay={!matchMedia("(prefers-reduced-motion: reduce)").matches}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
        />
      )}
      {hold ? (
        <small>Hold position</small>
      ) : (
        <button
          onClick={() => {
            const v = video.current;
            if (v?.paused) void v.play().catch(() => setPlaying(false));
            else v?.pause();
          }}
        >
          {playing ? "Pause" : "Play"}
        </button>
      )}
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
}
