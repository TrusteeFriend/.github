// Inbound keyword handling. These mirror Twilio's Advanced Opt-Out defaults so
// our authoritative internal opt-out list stays in sync with the carrier-level
// state Twilio manages.

const STOP_KEYWORDS = new Set(["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT"]);
const START_KEYWORDS = new Set(["START", "YES", "UNSTOP"]);
const HELP_KEYWORDS = new Set(["HELP", "INFO"]);

export type KeywordKind = "stop" | "start" | "help" | "other";

export function classifyKeyword(body: string): KeywordKind {
    const normalized = body.trim().toUpperCase();
    if (STOP_KEYWORDS.has(normalized)) return "stop";
    if (START_KEYWORDS.has(normalized)) return "start";
    if (HELP_KEYWORDS.has(normalized)) return "help";
    return "other";
}
