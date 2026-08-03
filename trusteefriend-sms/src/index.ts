import type { AppEnv } from "./types";
import { getMissingBinding } from "./util/env";
import { json } from "./util/http";
import { handleSend } from "./routes/send";
import { handleStatusWebhook } from "./routes/status";
import { handleInboundWebhook } from "./routes/inbound";

export default {
    async fetch(request: Request, env: AppEnv): Promise<Response> {
        const { pathname } = new URL(request.url);

        // Fail loudly if the deploy is only half-provisioned. Secrets are
        // human-supplied before production (see README).
        const missing = getMissingBinding(env);
        if (missing) {
            return json({ error: `missing configuration: ${missing}` }, 500);
        }

        const now = new Date().toISOString();

        if (request.method === "GET" && pathname === "/") {
            return json({ ok: true, service: "trusteefriend-sms" });
        }

        if (request.method === "POST" && pathname === "/api/sms/send") {
            return handleSend(request, env, now);
        }

        if (request.method === "POST" && pathname === "/webhooks/twilio/status") {
            return handleStatusWebhook(request, env, now);
        }

        if (request.method === "POST" && pathname === "/webhooks/twilio/inbound") {
            return handleInboundWebhook(request, env, now);
        }

        return json({ error: "not found" }, 404);
    },
};
