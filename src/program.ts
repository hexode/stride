import data from "./locales/ru/program.json" with { type: "json" };
export type Entry = {
  id: string;
  name: string;
  detail: string;
  sets: number;
  min: number;
  max: number;
  unit: "reps" | "sec";
};
export const program = data.program as Entry[][][];
export const phases = data.phases;
