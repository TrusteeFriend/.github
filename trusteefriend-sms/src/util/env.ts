import type { AppEnv } from "../types";

// Bindings/secrets that must be present for the Worker to function at all.
// Secrets are provisioned by a human before production (see README); we fail
// loudly with a 500 rather than silently misbehaving if one is absent.
const REQUIRED_BINDINGS = [
    "DB",
    "TWILIO_ACCOUNT_SID",
    "TWILIO_AUTH_TOKEN",
    "SMS_INTERNAL_API_KEY",
    "BUSINESS_NAME",
    "SUPPORT_PHONE",
    "SUPPORT_EMAIL",
] as const;

// Returns a human-readable reason string if configuration is incomplete,
// otherwise null. Checked on every request so a half-provisioned deploy
// surfaces immediately instead of failing deep inside a Twilio call.
export function getMissingBinding(env: Partial<AppEnv> | undefined): string | null {
    if (!env) return "env";
    for (const binding of REQUIRED_BINDINGS) {
        if (!env[binding]) return binding;
    }
    // Exactly one sender path is required: a Messaging Service (preferred) or a
    // bare From number as a fallback.
    if (!env.TWILIO_MESSAGING_SERVICE_SID && !env.TWILIO_FROM_NUMBER) {
        return "TWILIO_MESSAGING_SERVICE_SID or TWILIO_FROM_NUMBER";
    }
    return null;
}
