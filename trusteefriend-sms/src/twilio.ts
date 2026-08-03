import { timingSafeEqualString } from "./util/secrets";

const TWILIO_API_BASE = "https://api.twilio.com/2010-04-01";

// Compute the Twilio request signature per
// https://www.twilio.com/docs/usage/webhooks/webhooks-security :
//   1. Start with the full request URL exactly as Twilio called it (including
//      any query string).
//   2. Append every POST parameter, sorted by key, as key immediately followed
//      by value with no separators.
//   3. HMAC-SHA1 that string with the account auth token as the key.
//   4. Base64-encode the digest.
// Implemented with Web Crypto because the Node `crypto` module is unavailable
// on the Workers runtime.
export async function computeTwilioSignature(
    url: string,
    params: Record<string, string>,
    authToken: string,
): Promise<string> {
    let data = url;
    for (const key of Object.keys(params).sort()) {
        data += key + params[key];
    }
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
        "raw",
        encoder.encode(authToken),
        { name: "HMAC", hash: "SHA-1" },
        false,
        ["sign"],
    );
    const mac = await crypto.subtle.sign("HMAC", key, encoder.encode(data));
    return bytesToBase64(new Uint8Array(mac));
}

// Constant-time verification of the X-Twilio-Signature header. Returns false
// for a missing header, an empty token, or any mismatch.
export async function verifyTwilioSignature(
    url: string,
    params: Record<string, string>,
    signatureHeader: string | null | undefined,
    authToken: string,
): Promise<boolean> {
    if (!signatureHeader || !authToken) return false;
    const expected = await computeTwilioSignature(url, params, authToken);
    return timingSafeEqualString(signatureHeader, expected);
}

export interface TwilioSender {
    messagingServiceSid?: string;
    fromNumber?: string;
}

export type SendResult =
    | { ok: true; sid: string; status: string }
    | { ok: false; httpStatus: number; code?: string; message: string };

// Send a single SMS via the Twilio REST API. Uses a Messaging Service when one
// is configured (preferred), otherwise a bare From number.
export async function sendSms(
    accountSid: string,
    authToken: string,
    sender: TwilioSender,
    args: { to: string; body: string; statusCallback: string },
): Promise<SendResult> {
    const form = new URLSearchParams();
    form.set("To", args.to);
    form.set("Body", args.body);
    form.set("StatusCallback", args.statusCallback);
    if (sender.messagingServiceSid) {
        form.set("MessagingServiceSid", sender.messagingServiceSid);
    } else if (sender.fromNumber) {
        form.set("From", sender.fromNumber);
    } else {
        return { ok: false, httpStatus: 500, message: "no Twilio sender configured" };
    }

    const auth = bytesToBase64(new TextEncoder().encode(`${accountSid}:${authToken}`));
    let response: Response;
    try {
        response = await fetch(`${TWILIO_API_BASE}/Accounts/${accountSid}/Messages.json`, {
            method: "POST",
            headers: {
                Authorization: `Basic ${auth}`,
                "Content-Type": "application/x-www-form-urlencoded",
            },
            body: form.toString(),
        });
    } catch (error) {
        return { ok: false, httpStatus: 502, message: `twilio request failed: ${String(error)}` };
    }

    let payload: any = null;
    try {
        payload = await response.json();
    } catch {
        // fall through; handled below
    }

    if (!response.ok || !payload?.sid) {
        return {
            ok: false,
            httpStatus: response.status,
            code: payload?.code != null ? String(payload.code) : undefined,
            message: payload?.message ? String(payload.message) : `twilio error (${response.status})`,
        };
    }
    return { ok: true, sid: String(payload.sid), status: String(payload.status ?? "queued") };
}

function bytesToBase64(bytes: Uint8Array): string {
    let binary = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
}
