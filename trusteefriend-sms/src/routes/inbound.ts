import type { AppEnv } from "../types";
import { resolveTwilioConfig, templateContext } from "../config";
import { addOptOut, bodyPreview, insertLog, removeOptOut } from "../db";
import { classifyKeyword } from "../keywords";
import { verifyTwilioSignature } from "../twilio";
import { readTwilioForm } from "../twilioRequest";
import { json, noContent, twiml } from "../util/http";

// POST /webhooks/twilio/inbound — inbound SMS to our number. Public, so verify
// the signature first and reject forgeries with 403.
export async function handleInboundWebhook(request: Request, env: AppEnv, now: string): Promise<Response> {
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

    const from = params.From || "";
    const body = params.Body || "";
    const kind = classifyKeyword(body);

    // Always log the inbound message (short preview only).
    await insertLog(
        env,
        {
            toNumber: from,
            status: "inbound",
            direction: "inbound",
            bodyPreview: bodyPreview(body),
        },
        now,
    );

    switch (kind) {
        case "stop":
            // Record the opt-out in our authoritative table so the send endpoint
            // can suppress before ever calling Twilio. If a Messaging Service
            // with Advanced Opt-Out is configured, Twilio also applies the
            // carrier-level opt-out and sends its own confirmation — so we return
            // an empty TwiML response and do NOT double-send one.
            await addOptOut(env, from, "keyword", now);
            return twiml();
        case "start":
            await removeOptOut(env, from);
            return twiml();
        case "help": {
            const ctx = templateContext(env);
            // NOTE: if the Messaging Service's Advanced Opt-Out is configured to
            // answer HELP itself, disable this reply (or that one) to avoid a
            // duplicate — see README.
            const message = `${ctx.businessName}: Need help? Contact us at ${ctx.supportPhone} or ${ctx.supportEmail}. Reply STOP to opt out.`;
            return twiml(message);
        }
        default:
            // v1: inbound replies are logged only, not surfaced to staff.
            return noContent();
    }
}
