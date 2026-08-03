import type { AppEnv, SendRequestBody } from "../types";
import { publicOrigin, resolveTwilioConfig, templateContext } from "../config";
import {
    MissingTemplateVarError,
    renderTemplate,
    UnknownTemplateError,
    type TemplateVars,
} from "../templates";
import { bodyPreview, insertLog, isOptedOut } from "../db";
import { sendSms } from "../twilio";
import { isE164 } from "../util/phone";
import { json } from "../util/http";
import { timingSafeEqualSecret } from "../util/secrets";

// POST /api/sms/send — internal, bearer-authenticated. Called by the Document
// Engine / existing Worker chain to send a templated transactional SMS.
export async function handleSend(request: Request, env: AppEnv, now: string): Promise<Response> {
    // Auth: bearer token must match SMS_INTERNAL_API_KEY.
    const bearer = extractBearer(request.headers.get("Authorization"));
    if (!(await timingSafeEqualSecret(bearer, env.SMS_INTERNAL_API_KEY))) {
        return json({ error: "unauthorized" }, 401);
    }

    // Parse + validate the body.
    let body: SendRequestBody;
    try {
        body = (await request.json()) as SendRequestBody;
    } catch {
        return json({ error: "invalid JSON body" }, 400);
    }

    const to = body.to;
    if (!isE164(to)) {
        return json({ error: "invalid 'to': must be E.164 (e.g. +15035551234)" }, 400);
    }
    const template = typeof body.template === "string" ? body.template : "";
    if (!template) {
        return json({ error: "missing 'template'" }, 400);
    }
    const vars: TemplateVars =
        body.vars && typeof body.vars === "object" && !Array.isArray(body.vars)
            ? (body.vars as TemplateVars)
            : {};
    const matterId = typeof body.matter_id === "string" ? body.matter_id : null;

    // Suppress opted-out numbers before doing anything else. Suppression is a
    // normal outcome, not an error.
    if (await isOptedOut(env, to)) {
        await insertLog(
            env,
            {
                toNumber: to,
                template,
                matterId,
                status: "suppressed",
                direction: "outbound",
                bodyPreview: "[suppressed: opted_out]",
            },
            now,
        );
        return json({ status: "suppressed", reason: "opted_out" }, 200);
    }

    // Render the named template. Unknown templates and missing vars are 400s.
    let renderedBody: string;
    try {
        renderedBody = renderTemplate(template, vars, templateContext(env));
    } catch (error) {
        if (error instanceof UnknownTemplateError) {
            return json({ error: `unknown template: ${template}` }, 400);
        }
        if (error instanceof MissingTemplateVarError) {
            return json({ error: error.message }, 400);
        }
        throw error;
    }

    // Defensive rate limit, keyed by destination number. Fails open only when
    // the binding is absent (local/test); a configured limiter that says "no"
    // returns 429.
    if (env.SEND_RATE_LIMITER) {
        const { success } = await env.SEND_RATE_LIMITER.limit({ key: to });
        if (!success) {
            return json({ error: "rate limited" }, 429);
        }
    }

    // Send via Twilio, with a StatusCallback pointing at our status webhook.
    const { accountSid, authToken, sender } = await resolveTwilioConfig(env);
    const statusCallback = `${publicOrigin(env, request)}/webhooks/twilio/status`;
    const result = await sendSms(accountSid, authToken, sender, {
        to,
        body: renderedBody,
        statusCallback,
    });

    if (!result.ok) {
        // Record the failed attempt for audit, then surface a 502.
        await insertLog(
            env,
            {
                toNumber: to,
                template,
                matterId,
                status: "failed",
                errorCode: result.code ?? null,
                direction: "outbound",
                bodyPreview: bodyPreview(renderedBody),
            },
            now,
        );
        return json({ status: "error", error: result.message, code: result.code }, 502);
    }

    // Log the queued message with the returned Twilio SID.
    await insertLog(
        env,
        {
            twilioSid: result.sid,
            toNumber: to,
            template,
            matterId,
            status: "queued",
            direction: "outbound",
            bodyPreview: bodyPreview(renderedBody),
        },
        now,
    );

    return json({ status: "queued", sid: result.sid }, 202);
}

function extractBearer(header: string | null): string | null {
    if (!header) return null;
    const match = header.match(/^Bearer\s+(.+)$/i);
    return match ? match[1].trim() : null;
}
