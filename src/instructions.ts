import exerciseInstructions from "./locales/ru/exercises.json" with { type: "json" };
export const instructions: Record<
  string,
  { steps: string[]; count: string; cue: string }
> = exerciseInstructions;
