import russian from "./locales/ru/ui.json" with { type: "json" };

const messages: Readonly<Record<string, string>> = russian;

export function t(message: string, ...values: unknown[]): string {
  return (messages[message] ?? message).replace(/\{(\d+)\}/g, (token, index) =>
    Number(index) < values.length ? String(values[Number(index)]) : token,
  );
}
