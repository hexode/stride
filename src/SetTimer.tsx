import { useEffect, useState } from "react";
export function SetTimer({ seconds }: { seconds: number }) {
  const [end, setEnd] = useState<number | null>(null),
    [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (end === null || now >= end) return;
    const t = window.setTimeout(
      () => setNow(Date.now()),
      Math.min(250, end - now),
    );
    return () => clearTimeout(t);
  }, [end, now]);
  const remaining =
    end === null ? seconds : Math.max(0, Math.ceil((end - now) / 1000));
  return (
    <button
      className="subtle timer-control"
      onClick={() => {
        if (end !== null && remaining > 0) {
          setEnd(null);
          return;
        }
        const t = Date.now();
        setNow(t);
        setEnd(t + seconds * 1000);
      }}
    >
      {end === null
        ? "Start timer"
        : remaining > 0
          ? remaining + " s · Reset"
          : "Time up · Restart"}
    </button>
  );
}
