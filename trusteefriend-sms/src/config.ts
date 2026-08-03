import type { AppEnv } from "./types";
import type { TemplateContext } from "./templates";
import type { TwilioSender } from "./twilio";
import { getSecretValue } from "./util/secrets";

export interface TwilioConfig {
    accountSid: string;
    authToken: string;
    sender: TwilioSender;
}

// Resolve Twilio credentials + sender from env, transparently handling both
// plain-string secrets (`wrangler secret put`) and Secrets Store bindings.
export async function resolveTwilioConfig(env: AppEnv): Promise<TwilioConfig> {
    const [accountSid, authToken, messagingServiceSid, fromNumber] = await Promise.all([
        getSecretValue(env.TWILIO_ACCOUNT_SID),
        getSecretValue(env.TWILIO_AUTH_TOKEN),
        getSecretValue(env.TWILIO_MESSAGING_SERVICE_SID),
        getSecretValue(env.TWILIO_FROM_NUMBER),
    ]);
    return {
        accountSid,
        authToken,
        sender: {
            messagingServiceSid: messagingServiceSid || undefined,
            fromNumber: fromNumber || undefined,
        },
    };
}

export function templateContext(env: AppEnv): TemplateContext {
    return {
        businessName: env.BUSINESS_NAME,
        supportEmail: env.SUPPORT_EMAIL,
        supportPhone: env.SUPPORT_PHONE,
    };
}

// Absolute origin used to build Twilio callback URLs. Prefer an explicit
// PUBLIC_BASE_URL; otherwise fall back to the origin Twilio/callers reached us
// on, which is correct whenever the Worker is directly addressable.
export function publicOrigin(env: AppEnv, request: Request): string {
    if (env.PUBLIC_BASE_URL) return env.PUBLIC_BASE_URL.replace(/\/+$/, "");
    return new URL(request.url).origin;
}
