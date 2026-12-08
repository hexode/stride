export function formatText(message: string, ...values: unknown[]): string {
  return message.replace(/\{(\d+)\}/g, (token, index) =>
    Number(index) < values.length ? String(values[Number(index)]) : token,
  );
}
