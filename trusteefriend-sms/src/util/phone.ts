// E.164: a leading "+", a non-zero country-code digit, then up to 14 more
// digits (15 digits total maximum).
const E164 = /^\+[1-9]\d{1,14}$/;

export function isE164(value: unknown): value is string {
    return typeof value === "string" && E164.test(value);
}
