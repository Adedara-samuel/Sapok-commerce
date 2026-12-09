/**
 * Normalise a phone number to WhatsApp's international format: digits only,
 * country code first, no "+" (e.g. "0803 123 4567" → "2348031234567").
 * Nigerian local numbers (0 + 10 digits) get the 234 prefix; numbers already in
 * international form (with or without + / 00) are kept. Returns null when the
 * result can't be a valid E.164 number.
 */
export function toWhatsappNumber(raw: string | null | undefined, defaultCountry = "234"): string | null {
  if (!raw) return null;
  let s = raw.trim();
  const plus = s.startsWith("+");
  s = s.replace(/\D/g, "");
  if (!s) return null;
  if (!plus && s.startsWith("00")) s = s.slice(2);
  else if (!plus && s.startsWith("0") && defaultCountry === "234" && s.length === 11) s = `234${s.slice(1)}`;
  else if (!plus && s.length === 10 && defaultCountry === "234" && /^[789]/.test(s)) s = `234${s}`;
  // Nigeria: 234 + 10 digits starting 7/8/9 (mobile ranges).
  if (s.startsWith("234")) return /^234[789]\d{9}$/.test(s) ? s : null;
  // Other countries: E.164 allows 8–15 digits, never starting with 0.
  return /^[1-9]\d{7,14}$/.test(s) ? s : null;
}

/** "2348031234567" → "+234 803 123 4567" for display. */
export function formatWhatsappNumber(n: string) {
  const m = n.match(/^234(\d{3})(\d{3})(\d{4})$/);
  return m ? `+234 ${m[1]} ${m[2]} ${m[3]}` : `+${n}`;
}
