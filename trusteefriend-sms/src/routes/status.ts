import type { AppEnv, MessageStatus } from "../types";
import { resolveTwilioConfig } from "../config";
import { updateLogStatusBySid } from "../db";
import { verifyTwilioSignature } from "../twilio";
import { readTwilioForm } from "../twilioRequest";
import { json, noContent } from "../util/http";

const KNOWN_STATUSES: ReadonlySet<string> = new Set([
    "queued",
    "sent",
    "delivered",
    "failed",
    "undelivered",
]);

// POST /webhooks/twilio/status — Twilio delivery status callbacks. Public, so
// the signature check is the only gate; verify before touching anything.
export async function handleStatusWebhook(request: Request, env: AppEnv, now: string): Promise<Response> {
    const { authToken } = await resolveTwilioConfig(env);
    const { params, signatureUrl } = await readTwilioForm(request);

    const verified = await verifyTwilioSignature(
        signatureUrl,
        params,
        request.headers.get("X-Twilio-Signature"),
        authToken,
    );
    if (!verified) {
        return json({ error: "invalid signature" }, 403);
    }

    const sid = params.MessageSid || params.SmsSid || "";
    const rawStatus = params.MessageStatus || params.SmsStatus || "";
    const errorCode = params.ErrorCode ? String(params.ErrorCode) : null;

    if (sid && KNOWN_STATUSES.has(rawStatus)) {
        await updateLogStatusBySid(env, sid, rawStatus as MessageStatus, errorCode, now);
    }
    return noContent();
}
