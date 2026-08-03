// A secret is either a plain string (from `wrangler secret put`) or a Secrets
// Store binding exposing `get()`. `getSecretValue` normalises both.
export type SecretBinding = string | { get(): Promise<string> };

export interface RateLimiter {
    limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface AppEnv {
    DB: D1Database;
    SEND_RATE_LIMITER?: RateLimiter;

    TWILIO_ACCOUNT_SID: SecretBinding;
    TWILIO_AUTH_TOKEN: SecretBinding;
    // Prefer a Messaging Service; fall back to a bare From number.
    TWILIO_MESSAGING_SERVICE_SID?: SecretBinding;
    TWILIO_FROM_NUMBER?: SecretBinding;
    SMS_INTERNAL_API_KEY: SecretBinding;

    BUSINESS_NAME: string;
    SUPPORT_PHONE: string;
    SUPPORT_EMAIL: string;
    PUBLIC_BASE_URL?: string;
}

export type Direction = "outbound" | "inbound";

export type MessageStatus =
    | "queued"
    | "sent"
    | "delivered"
    | "failed"
    | "undelivered"
    | "suppressed"
    | "inbound";

export interface SendRequestBody {
    to?: unknown;
    template?: unknown;
    vars?: unknown;
    matter_id?: unknown;
}
