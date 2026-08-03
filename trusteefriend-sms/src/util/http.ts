export function json(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
    });
}

// Empty 204 for webhook acks that carry no body.
export function noContent(): Response {
    return new Response(null, { status: 204 });
}

// TwiML (used for the HELP auto-reply). An empty <Response/> tells Twilio to
// send nothing, which is what we return for STOP/START so we never double-send
// a confirmation on top of a Messaging Service's Advanced Opt-Out reply.
export function twiml(message?: string): Response {
    const inner = message ? `<Message>${escapeXml(message)}</Message>` : "";
    return new Response(`<?xml version="1.0" encoding="UTF-8"?><Response>${inner}</Response>`, {
        status: 200,
        headers: { "Content-Type": "text/xml" },
    });
}

function escapeXml(value: string): string {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
}
