import type { SecretBinding } from "../types";

export async function getSecretValue(binding: SecretBinding | undefined): Promise<string> {
    if (binding == null) return "";
    return typeof binding === "string" ? binding : await binding.get();
}

export async function timingSafeEqualSecret(
    actual: string | null | undefined,
    expectedBinding: SecretBinding | undefined,
): Promise<boolean> {
    const expected = await getSecretValue(expectedBinding);
    // An unset expected secret must never match; treat it as a non-match.
    if (expected === "") return false;
    return timingSafeEqualString(actual ?? "", expected);
}

export function timingSafeEqualString(actual: string, expected: string): boolean {
    const encoder = new TextEncoder();
    const actualBytes = encoder.encode(actual);
    const expectedBytes = encoder.encode(expected);
    const maxLength = Math.max(actualBytes.length, expectedBytes.length, 1);
    const actualPadded = new Uint8Array(maxLength);
    const expectedPadded = new Uint8Array(maxLength);

    actualPadded.set(actualBytes.slice(0, maxLength));
    expectedPadded.set(expectedBytes.slice(0, maxLength));

    let diff = actualBytes.length ^ expectedBytes.length;
    for (let i = 0; i < maxLength; i += 1) {
        diff |= actualPadded[i] ^ expectedPadded[i];
    }
    return diff === 0;
}
