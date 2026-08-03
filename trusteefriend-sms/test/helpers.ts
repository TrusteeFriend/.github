import type { AppEnv } from "../src/types";

export interface LogRow {
    id: number;
    twilio_sid: string | null;
    to_number: string;
    template: string | null;
    matter_id: string | null;
    status: string;
    error_code: string | null;
    direction: string;
    body_preview: string | null;
    created_at: string;
    updated_at: string;
}

// Minimal in-memory D1 double. It dispatches on the specific statements this
// Worker issues rather than implementing SQL, which keeps the tests focused on
// behaviour without a real database.
export class MockD1 {
    log: LogRow[] = [];
    optout = new Map<string, { number: string; reason: string; created_at: string }>();

    prepare(sql: string) {
        return {
            bind: (...args: any[]) => ({
                run: async () => this.run(sql, args),
                first: async <T = unknown>() => this.first(sql, args) as T,
                all: async () => ({ results: [] as unknown[] }),
            }),
        };
    }

    private run(sql: string, args: any[]) {
        if (sql.includes("INSERT INTO sms_log")) {
            const [twilio_sid, to_number, template, matter_id, status, error_code, direction, body_preview, created_at, updated_at] = args;
            this.log.push({ id: this.log.length + 1, twilio_sid, to_number, template, matter_id, status, error_code, direction, body_preview, created_at, updated_at });
        } else if (sql.includes("UPDATE sms_log")) {
            const [status, error_code, updated_at, twilio_sid] = args;
            for (const row of this.log) {
                if (row.twilio_sid === twilio_sid) {
                    row.status = status;
                    row.error_code = error_code;
                    row.updated_at = updated_at;
                }
            }
        } else if (sql.includes("INSERT INTO sms_optout")) {
            const [number, reason, created_at] = args;
            if (!this.optout.has(number)) this.optout.set(number, { number, reason, created_at });
        } else if (sql.includes("DELETE FROM sms_optout")) {
            this.optout.delete(args[0]);
        }
        return { success: true };
    }

    private first(sql: string, args: any[]) {
        if (sql.includes("FROM sms_optout")) {
            return this.optout.get(args[0]) ?? null;
        }
        return null;
    }
}

export function secret(value: string) {
    return { get: async () => value };
}

export const TEST_AUTH_TOKEN = "test-twilio-auth-token";
export const TEST_INTERNAL_KEY = "test-internal-api-key";

export function makeEnv(overrides: Partial<AppEnv> = {}): AppEnv & { DB: MockD1 } {
    const db = new MockD1();
    const env = {
        DB: db,
        TWILIO_ACCOUNT_SID: secret("ACtestaccountsid00000000000000000"),
        TWILIO_AUTH_TOKEN: secret(TEST_AUTH_TOKEN),
        TWILIO_MESSAGING_SERVICE_SID: secret("MGtestmessagingservice0000000000000"),
        SMS_INTERNAL_API_KEY: secret(TEST_INTERNAL_KEY),
        BUSINESS_NAME: "TrusteeFriend",
        SUPPORT_PHONE: "+1 (888) 251-2553",
        SUPPORT_EMAIL: "team@trusteefriend.com",
        ...overrides,
    } as unknown as AppEnv & { DB: MockD1 };
    return env;
}
