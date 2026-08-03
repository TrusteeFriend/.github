import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "../src/index";
import { makeEnv, TEST_INTERNAL_KEY } from "./helpers";

const NOW = "2026-08-03T00:00:00.000Z";

function sendRequest(body: unknown, opts: { auth?: string } = {}): Request {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (opts.auth !== undefined) headers.Authorization = `Bearer ${opts.auth}`;
    return new Request("https://sms.trusteefriend.com/api/sms/send", {
        method: "POST",
        headers,
        body: JSON.stringify(body),
    });
}

// Stub Twilio's Messages.json endpoint with a queued response.
function stubTwilioOk(sid = "SMtest0000000000000000000000000000") {
    return vi.spyOn(globalThis, "fetch").mockResolvedValue(
        new Response(JSON.stringify({ sid, status: "queued" }), {
            status: 201,
            headers: { "Content-Type": "application/json" },
        }),
    );
}

afterEach(() => {
    vi.restoreAllMocks();
});

describe("POST /api/sms/send", () => {
    it("rejects a missing/incorrect bearer token with 401", async () => {
        const env = makeEnv();
        const noAuth = await worker.fetch(sendRequest({ to: "+15035551234", template: "documents_ready" }), env);
        expect(noAuth.status).toBe(401);

        const badAuth = await worker.fetch(
            sendRequest({ to: "+15035551234", template: "documents_ready" }, { auth: "wrong" }),
            env,
        );
        expect(badAuth.status).toBe(401);
    });

    it("rejects a malformed (non-E.164) number with 400", async () => {
        const env = makeEnv();
        const res = await worker.fetch(
            sendRequest({ to: "5035551234", template: "documents_ready", vars: { first_name: "Dana", portal_url: "https://x" } }, { auth: TEST_INTERNAL_KEY }),
            env,
        );
        expect(res.status).toBe(400);
    });

    it("rejects an unknown template name with 400", async () => {
        const env = makeEnv();
        const res = await worker.fetch(
            sendRequest({ to: "+15035551234", template: "not_a_real_template", vars: {} }, { auth: TEST_INTERNAL_KEY }),
            env,
        );
        expect(res.status).toBe(400);
    });

    it("suppresses an opted-out number without calling Twilio", async () => {
        const env = makeEnv();
        env.DB.optout.set("+15035551234", { number: "+15035551234", reason: "keyword", created_at: NOW });
        const fetchSpy = vi.spyOn(globalThis, "fetch");

        const res = await worker.fetch(
            sendRequest({ to: "+15035551234", template: "documents_ready", vars: { first_name: "Dana", portal_url: "https://x" } }, { auth: TEST_INTERNAL_KEY }),
            env,
        );

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ status: "suppressed", reason: "opted_out" });
        expect(fetchSpy).not.toHaveBeenCalled();
        // A suppression row is logged.
        expect(env.DB.log.some((r) => r.status === "suppressed")).toBe(true);
    });

    it("queues a valid send, returns the sid, and writes a log row", async () => {
        const env = makeEnv();
        const fetchSpy = stubTwilioOk("SMabc123");

        const res = await worker.fetch(
            sendRequest(
                { to: "+15035551234", template: "documents_ready", vars: { first_name: "Dana", portal_url: "https://portal.example/x" }, matter_id: "M-1" },
                { auth: TEST_INTERNAL_KEY },
            ),
            env,
        );

        expect(res.status).toBe(202);
        expect(await res.json()).toEqual({ status: "queued", sid: "SMabc123" });

        // Twilio was called with the messaging service + a StatusCallback.
        expect(fetchSpy).toHaveBeenCalledTimes(1);
        const [, init] = fetchSpy.mock.calls[0];
        const sentBody = String((init as RequestInit).body);
        expect(sentBody).toContain("MessagingServiceSid=MG");
        expect(sentBody).toContain("StatusCallback=");
        expect(decodeURIComponent(sentBody)).toContain("/webhooks/twilio/status");

        // A queued log row with the returned sid exists.
        const row = env.DB.log.find((r) => r.twilio_sid === "SMabc123");
        expect(row).toBeTruthy();
        expect(row?.status).toBe("queued");
        expect(row?.matter_id).toBe("M-1");
        expect(row?.direction).toBe("outbound");
    });
});
