// Parse a Twilio webhook's form-encoded body into a flat string map and return
// the exact URL to sign. Twilio signs the full URL it actually POSTed to
// (scheme/host/path/query), which is precisely `request.url` as received —
// do not rebuild it from config, or the signature will not match.
export async function readTwilioForm(
    request: Request,
): Promise<{ params: Record<string, string>; signatureUrl: string }> {
    const params: Record<string, string> = {};
    try {
        const form = await request.formData();
        for (const [key, value] of form.entries()) {
            params[key] = typeof value === "string" ? value : "";
        }
    } catch {
        // Non-form body → empty params; the signature check will then fail,
        // which is the correct outcome for a malformed/forged request.
    }
    return { params, signatureUrl: request.url };
}
