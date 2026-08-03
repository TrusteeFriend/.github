import type { AppEnv, Direction, MessageStatus } from "./types";

// First ~40 chars only. We deliberately avoid persisting full message bodies,
// which can carry PII; the preview is enough for audit/debugging.
export function bodyPreview(body: string): string {
    return body.slice(0, 40);
}

export interface LogInsert {
    twilioSid?: string | null;
    toNumber: string;
    template?: string | null;
    matterId?: string | null;
    status: MessageStatus;
    errorCode?: string | null;
    direction: Direction;
    bodyPreview?: string | null;
}

// Insert a row into sms_log. `now` is passed in so callers control the clock
// (and tests stay deterministic).
export async function insertLog(env: AppEnv, row: LogInsert, now: string): Promise<void> {
    await env.DB.prepare(
        `INSERT INTO sms_log
           (twilio_sid, to_number, template, matter_id, status, error_code, direction, body_preview, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
        .bind(
            row.twilioSid ?? null,
            row.toNumber,
            row.template ?? null,
            row.matterId ?? null,
            row.status,
            row.errorCode ?? null,
            row.direction,
            row.bodyPreview ?? null,
            now,
            now,
        )
        .run();
}

// Update the status (and optional error code) of the outbound row matching a
// Twilio message SID. Used by the status-callback webhook.
export async function updateLogStatusBySid(
    env: AppEnv,
    sid: string,
    status: MessageStatus,
    errorCode: string | null,
    now: string,
): Promise<void> {
    await env.DB.prepare(
        `UPDATE sms_log
            SET status = ?, error_code = ?, updated_at = ?
          WHERE twilio_sid = ?`,
    )
        .bind(status, errorCode, now, sid)
        .run();
}

export async function isOptedOut(env: AppEnv, number: string): Promise<boolean> {
    const row = await env.DB.prepare(`SELECT number FROM sms_optout WHERE number = ?`)
        .bind(number)
        .first<{ number: string }>();
    return row != null;
}

// Idempotent: re-adding an already-opted-out number is a no-op.
export async function addOptOut(
    env: AppEnv,
    number: string,
    reason: string,
    now: string,
): Promise<void> {
    await env.DB.prepare(
        `INSERT INTO sms_optout (number, reason, created_at)
         VALUES (?, ?, ?)
         ON CONFLICT(number) DO NOTHING`,
    )
        .bind(number, reason, now)
        .run();
}

// Idempotent: removing a number that is not opted out is a no-op.
export async function removeOptOut(env: AppEnv, number: string): Promise<void> {
    await env.DB.prepare(`DELETE FROM sms_optout WHERE number = ?`).bind(number).run();
}
