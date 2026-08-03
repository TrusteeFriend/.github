import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "../src/index";
import { computeTwilioSignature } from "../src/twilio";
import { makeEnv, TEST_AUTH_TOKEN, TEST_INTERNAL_KEY } from "./helpers";

const INBOUND_URL = "https://sms.trusteefriend.com/webhooks/twilio/inbound";

// Build a Twilio-style form POST with a valid X-Twilio-Signature over the exact
// request URL + params.
async function signedInbound(params: Record<string, string>, url = INBOUND_URL): Promise<Request> {
    const signature = await computeTwilioSignature(url, params, TEST_AUTH_TOKEN);
    return new Request(url, {
        method: "POST",
        headers: { "X-Twilio-Signature": signature },
        body: new URLSearchParams(params),
    });
}

function internalSend(body: unknown): Request {
    return new Request("https://sms.trusteefriend.com/api/sms/send", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${TEST_INTERNAL_KEY}` },
        body: JSON.stringify(body),
    });
}

afterEach(() => {
    vi.restoreAllMocks();
});

describe("POST /webhooks/twilio/inbound", () => {
    it("rejects an unsigned/forged request with 403", async () => {
        const env = makeEnv();
        const req = new Request(INBOUND_URL, {
            method: "POST",
            headers: { "X-Twilio-Signature": "forged" },
            body: new URLSearchParams({ From: "+15035551234", Body: "STOP" }),
        });
        const res = await worker.fetch(req, env);
        expect(res.status).toBe(403);
        // Nothing was written on a rejected request.
        expect(env.DB.optout.size).toBe(0);
        expect(env.DB.log.length).toBe(0);
    });

    it("STOP adds the number to the opt-out table and later sends suppress", async () => {
        const env = makeEnv();
        const stop = await worker.fetch(await signedInbound({ From: "+15035551234", Body: "Stop " }), env);
        expect(stop.status).toBe(200); // empty TwiML, no double confirmation
        expect(env.DB.optout.has("+15035551234")).toBe(true);

        // A subsequent send to that number is suppressed without calling Twilio.
        const fetchSpy = vi.spyOn(globalThis, "fetch");
        const send = await worker.fetch(
            internalSend({ to: "+15035551234", template: "documents_ready", vars: { first_name: "Dana", portal_url: "https://x" } }),
            env,
        );
        expect(send.status).toBe(200);
        expect(await send.json()).toEqual({ status: "suppressed", reason: "opted_out" });
        expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("STOP is idempotent", async () => {
        const env = makeEnv();
        await worker.fetch(await signedInbound({ From: "+15035551234", Body: "STOP" }), env);
        await worker.fetch(await signedInbound({ From: "+15035551234", Body: "STOP" }), env);
        expect(env.DB.optout.size).toBe(1);
    });

    it("START removes the number from the opt-out table", async () => {
        const env = makeEnv();
        env.DB.optout.set("+15035551234", { number: "+15035551234", reason: "keyword", created_at: "t" });

        const res = await worker.fetch(await signedInbound({ From: "+15035551234", Body: "start" }), env);
        expect(res.status).toBe(200);
        expect(env.DB.optout.has("+15035551234")).toBe(false);
    });

    it("HELP replies with a TwiML message naming the business and support contact", async () => {
        const env = makeEnv();
        const res = await worker.fetch(await signedInbound({ From: "+15035551234", Body: "HELP" }), env);
        expect(res.status).toBe(200);
        const text = await res.text();
        expect(text).toContain("TrusteeFriend");
        expect(text).toContain("team@trusteefriend.com");
        expect(text).toContain("<Message>");
    });

    it("logs an arbitrary inbound message and returns 204", async () => {
        const env = makeEnv();
        const res = await worker.fetch(await signedInbound({ From: "+15035551234", Body: "hello there" }), env);
        expect(res.status).toBe(204);
        expect(env.DB.log.some((r) => r.direction === "inbound")).toBe(true);
    });
});
