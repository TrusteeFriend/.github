import { describe, expect, it } from "vitest";
import { computeTwilioSignature, verifyTwilioSignature } from "../src/twilio";

// Known-good vector: the canonical Twilio webhook-security example input
// (URL https://mycompany.com/myapp.php?foo=1&bar=2, the five POST params
// below, auth token "12345"). The expected signature is the HMAC-SHA1/base64
// result per Twilio's documented algorithm, computed independently with an
// off-the-shelf HMAC-SHA1 implementation (Node crypto) — our Web Crypto
// implementation must reproduce it exactly.
const VECTOR = {
    url: "https://mycompany.com/myapp.php?foo=1&bar=2",
    token: "12345",
    params: {
        CallSid: "CA1234567890ABCDE",
        Caller: "+14158675309",
        Digits: "1234",
        From: "+14158675309",
        To: "+18005551212",
    },
    expected: "RSOYDt4T1cUTdK1PDd93/VVr8B8=",
};

describe("twilio signature", () => {
    it("computes the known-good signature", async () => {
        const sig = await computeTwilioSignature(VECTOR.url, VECTOR.params, VECTOR.token);
        expect(sig).toBe(VECTOR.expected);
    });

    it("verifies a correctly-signed request", async () => {
        const ok = await verifyTwilioSignature(VECTOR.url, VECTOR.params, VECTOR.expected, VECTOR.token);
        expect(ok).toBe(true);
    });

    it("rejects a tampered signature", async () => {
        const ok = await verifyTwilioSignature(VECTOR.url, VECTOR.params, "AAAAAAAAAAAAAAAAAAAAAAAAAAA=", VECTOR.token);
        expect(ok).toBe(false);
    });

    it("rejects a tampered parameter", async () => {
        const tampered = { ...VECTOR.params, Digits: "9999" };
        const ok = await verifyTwilioSignature(VECTOR.url, tampered, VECTOR.expected, VECTOR.token);
        expect(ok).toBe(false);
    });

    it("rejects a missing signature header", async () => {
        const ok = await verifyTwilioSignature(VECTOR.url, VECTOR.params, null, VECTOR.token);
        expect(ok).toBe(false);
    });
});
