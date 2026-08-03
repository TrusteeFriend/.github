// SMS templates live in code (not D1) for v1 so message content stays
// reviewable and versioned. Each template is a pure function of its vars.
//
// TCPA note: the transactional-vs-promotional classification below has legal
// consequences and is NOT a coding decision. Templates whose classification is
// genuinely ambiguous are marked `needsHumanReview: true` so a human signs off
// before they ship. "When in doubt, include STOP language."
//
// GSM-7 note: keep each rendered body at or under 160 characters to stay
// single-segment. Bodies interpolate a caller-supplied URL, so a long
// `portal_url` can push a message to a second segment — acceptable, just not
// free. The static text is kept short to leave headroom.

export type TemplateClassification = "transactional" | "promotional";

export interface TemplateContext {
    businessName: string;
    supportEmail: string;
    supportPhone: string;
}

export type TemplateVars = Record<string, string | number | undefined>;

interface TemplateDef {
    classification: TemplateClassification;
    // Vars that must be present (non-empty) to render.
    requiredVars: string[];
    // True when the transactional/promotional call is not clear-cut and a human
    // must confirm the classification before this template is used in prod.
    needsHumanReview?: boolean;
    render: (vars: TemplateVars, ctx: TemplateContext) => string;
}

export class UnknownTemplateError extends Error {}
export class MissingTemplateVarError extends Error {}

const TEMPLATES: Record<string, TemplateDef> = {
    // Client explicitly requested these documents at intake, so notifying them
    // that the documents are ready is transactional. Business identifier
    // included; no STOP language required for a clearly transactional message.
    documents_ready: {
        classification: "transactional",
        requiredVars: ["first_name", "portal_url"],
        render: (v, ctx) =>
            `${ctx.businessName}: Hi ${v.first_name}, your documents are ready. Review & sign here: ${v.portal_url}`,
    },

    // A signing reminder is tied to the same requested service, so it is
    // treated as transactional — but "reminder" nudges sit close to the
    // promotional line under TCPA, so this one is flagged for human review and
    // carries STOP language defensively.
    signing_reminder: {
        classification: "transactional",
        needsHumanReview: true,
        requiredVars: ["first_name", "portal_url"],
        render: (v, ctx) =>
            `${ctx.businessName}: Hi ${v.first_name}, a reminder to review & sign your documents: ${v.portal_url} Reply STOP to opt out.`,
    },
};

export function isKnownTemplate(name: string): boolean {
    return Object.prototype.hasOwnProperty.call(TEMPLATES, name);
}

export function templateClassification(name: string): TemplateClassification | null {
    return TEMPLATES[name]?.classification ?? null;
}

// Names of templates a human still needs to sign off on — surfaced by the
// README/tests, not a runtime block.
export function templatesNeedingReview(): string[] {
    return Object.entries(TEMPLATES)
        .filter(([, def]) => def.needsHumanReview)
        .map(([name]) => name);
}

export function renderTemplate(name: string, vars: TemplateVars, ctx: TemplateContext): string {
    const def = TEMPLATES[name];
    if (!def) {
        throw new UnknownTemplateError(`unknown template: ${name}`);
    }
    for (const key of def.requiredVars) {
        const value = vars[key];
        if (value === undefined || value === null || String(value).trim() === "") {
            throw new MissingTemplateVarError(`missing required var: ${key}`);
        }
    }
    return def.render(vars, ctx);
}
