import type { Metric } from "./core";
export const formatDate = (n: number) =>
  new Date(n).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
export const metrics: Record<Metric, string> = {
  sets: "Sets",
  reps: "Repetitions",
  seconds: "Seconds",
  volume: "Volume, kg × reps",
};
