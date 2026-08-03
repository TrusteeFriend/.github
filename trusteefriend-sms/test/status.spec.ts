import { describe, expect, it } from "vitest";
import worker from "../src/index";
import { computeTwilioSignature } from "../src/twilio";
import { makeEnv, TEST_AUTH_TOKEN } from "./helpers";

const STATUS_URL = "https://sms.trusteefriend.com/webhooks/twilio/status";

async function signedStatus(params: Record<string, string>): Promise<Request> {
    const signature = await computeTwilioSignature(STATUS_URL, params, TEST_AUTH_TOKEN);
    return new Request(STATUS_URL, {
        method: "POST",
        headers: { "X-Twilio-Signature": signature },
        body: new URLSearchParams(params),
    });
}

describe("POST /webhooks/twilio/status", () => {
    it("rejects an invalid signature with 403", async () => {
        const env = makeEnv();
        const req = new Request(STATUS_URL, {
            method: "POST",
            headers: { "X-Twilio-Signature": "nope" },
            body: new URLSearchParams({ MessageSid: "SM1", MessageStatus: "delivered" }),
        });
        expect((await worker.fetch(req, env)).status).toBe(403);
    });

    it("updates the matching log row's status and error code", async () => {
        const env = makeEnv();
        // Seed a queued outbound row.
        env.DB.log.push({
            id: 1,
            twilio_sid: "SM1",
            to_number: "+15035551234",
            template: "documents_ready",
            matter_id: null,
            status: "queued",
            error_code: null,
            direction: "outbound",
            body_preview: "TrusteeFriend: ...",
            created_at: "t",
            updated_at: "t",
        });

        const delivered = await worker.fetch(
            await signedStatus({ MessageSid: "SM1", MessageStatus: "delivered" }),
            env,
        );
        expect(delivered.status).toBe(204);
        expect(env.DB.log[0].status).toBe("delivered");

        const failed = await worker.fetch(
            await signedStatus({ MessageSid: "SM1", MessageStatus: "failed", ErrorCode: "30006" }),
            env,
        );
        expect(failed.status).toBe(204);
        expect(env.DB.log[0].status).toBe("failed");
        expect(env.DB.log[0].error_code).toBe("30006");
    });
});
