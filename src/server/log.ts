/**
 * Structured one-line JSON logs. Vercel (and most log platforms) index these,
 * so they can be searched and alerted on. Never pass secrets, tokens, card data
 * or password hashes in `data`.
 */
type Level = "info" | "warn" | "error";

export function logEvent(level: Level, event: string, data: Record<string, unknown> = {}) {
  const line = JSON.stringify({ level, event, at: new Date().toISOString(), ...data });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}
