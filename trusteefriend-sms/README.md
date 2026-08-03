# trusteefriend-sms

A self-contained Cloudflare Worker that sends **transactional** SMS (e.g.
"your documents are ready", signing reminders) via Twilio and handles delivery
status, inbound replies, and opt-outs.

It exposes one internal API the Document Engine / existing Worker chain calls to
send messages, plus two public webhook endpoints Twilio calls back into.

- **Runtime:** Cloudflare Workers (Wrangler, TypeScript). Talks to the Twilio
  REST API directly via `fetch` — **not** the Twilio Node SDK, which pulls in
  Node built-ins that do not run cleanly on Workers.
- **Storage:** one Cloudflare D1 database with two tables (`sms_log`,
  `sms_optout`).
- **Signing:** Twilio webhook signatures verified with Web Crypto
  (`crypto.subtle`), since Node's `crypto` module is unavailable on Workers.

Designed so promotional sends can be added later without reworking the core
(templates carry a `classification`, opt-out is enforced centrally).

---

## Endpoints

### `POST /api/sms/send` — internal, authenticated

Called by the Document Engine. Auth: `Authorization: Bearer <SMS_INTERNAL_API_KEY>`
(rejected with `401` if absent or wrong).

Request body:

```json
{
  "to": "+15035551234",
  "template": "documents_ready",
  "vars": { "first_name": "Dana", "portal_url": "https://portal.example/abc" },
  "matter_id": "optional-internal-reference"
}
```

Behaviour:

1. Validates `to` is E.164 (`400` if malformed).
2. Looks up `to` in `sms_optout`. If opted out, **does not send** — returns
   `200 { "status": "suppressed", "reason": "opted_out" }` and logs the
   suppression. Suppression is a normal outcome, not an error.
3. Renders the body from a **named template** (unknown name → `400`). Free-form
   `body` is intentionally **not** accepted in v1 (keeps content reviewable and
   closes an arbitrary-outbound-text injection path).
4. POSTs to Twilio `Messages.json` with `MessagingServiceSid` (or `From`), `To`,
   `Body`, and a `StatusCallback` pointing at the status webhook below.
5. Inserts an `sms_log` row (`status = queued`, stores the Twilio `sid`).
6. Returns `202 { "status": "queued", "sid": "SM..." }`.

The endpoint is rate-limited per destination number (Cloudflare Rate Limiting
binding, 60/60s by default).

### `POST /webhooks/twilio/status` — public, signature-verified

Twilio delivery-status callbacks. Verifies `X-Twilio-Signature` (→ `403` if
invalid) **before anything else**, updates the matching `sms_log` row
(`MessageSid`) with the new `MessageStatus` (`sent`/`delivered`/`failed`/
`undelivered`) and `ErrorCode` when present, and returns `204`.

### `POST /webhooks/twilio/inbound` — public, signature-verified

Inbound SMS to the number. Verifies the signature (→ `403` if invalid), parses
`From`/`Body`, logs the message, then:

- **STOP keywords** (`STOP`, `STOPALL`, `UNSUBSCRIBE`, `CANCEL`, `END`, `QUIT`):
  add `From` to `sms_optout` (idempotent) and return empty TwiML.
- **START keywords** (`START`, `YES`, `UNSTOP`): remove `From` from `sms_optout`.
- **HELP / INFO**: reply (TwiML) with the business name and support contact
  (`+1 (888) 251-2553` / `team@trusteefriend.com`).
- **Anything else**: logged only, `204`. There is **no auto-responder** in v1,
  and **inbound replies are not surfaced to staff** — they live in `sms_log`
  only.

#### Interaction with Twilio Advanced Opt-Out

When using a Messaging Service with **Advanced Opt-Out**, Twilio also applies the
carrier-level opt-out and sends its own STOP/START/HELP confirmations. This
Worker's `sms_optout` table is the **authoritative internal record** so the send
endpoint can suppress *before* ever calling Twilio. To avoid double-sending:

- On STOP/START the Worker returns **empty TwiML** (no confirmation of its own).
- The Worker *does* send a HELP reply. If your Messaging Service is also
  configured to answer HELP, disable one of the two so users don't get a
  duplicate.

---

## Templates

Templates are a typed map in `src/templates.ts` (not in D1 for v1). Each is a
function of `vars` returning a string. Launch set:

| template           | classification            | required vars              |
| ------------------ | ------------------------- | -------------------------- |
| `documents_ready`  | transactional             | `first_name`, `portal_url` |
| `signing_reminder` | transactional ⚠ *review*  | `first_name`, `portal_url` |

Every template includes the business identifier. Clearly transactional messages
(`documents_ready`) do not carry STOP language; `signing_reminder` is flagged
`needsHumanReview` because reminder nudges sit near the promotional line under
TCPA, so it carries "Reply STOP to opt out." **⚠ `signing_reminder`'s
transactional-vs-promotional classification needs human sign-off before
production** — that call has TCPA consequences and is not a coding decision.

Keep each rendered body ≤160 GSM-7 characters to stay single-segment. Bodies
interpolate a caller-supplied `portal_url`, so a long URL can push a message to
a second segment (acceptable, just not free).

---

## Data model (D1)

See [`migrations/0001_init.sql`](migrations/0001_init.sql): `sms_log` (message
log, both directions) and `sms_optout` (E.164 → opt-out record). We store only a
~40-char `body_preview` for audit — **not** full message bodies, which can carry
PII.

---

## Setup

```bash
npm install

# 1. Create the D1 database and copy the printed database_id into wrangler.jsonc.
npx wrangler d1 create trusteefriend_sms

# 2. Apply the schema.
npm run db:migrate:remote      # or db:migrate:local for local dev

# 3. Provision secrets (see below).
# 4. Deploy.
npm run deploy
```

### Required secrets (human-supplied — never commit values)

These are set up in the Twilio Console by a human before this runs in
production, and provisioned here with `wrangler secret put <NAME>` (or the
Cloudflare Secrets Store). The Worker validates their presence at startup and
returns `500 { "error": "missing configuration: ..." }` if any is absent.

| secret                         | purpose                                                                 |
| ------------------------------ | ----------------------------------------------------------------------- |
| `TWILIO_ACCOUNT_SID`           | Twilio account SID.                                                      |
| `TWILIO_AUTH_TOKEN`            | Twilio auth token. Also the HMAC key for webhook signature validation.  |
| `TWILIO_MESSAGING_SERVICE_SID` | **Preferred** sender — sender pooling, sticky sender, Advanced Opt-Out.  |
| `TWILIO_FROM_NUMBER`           | Fallback sender (E.164). Used **only** if no Messaging Service is set.   |
| `SMS_INTERNAL_API_KEY`         | Shared bearer secret the Document Engine presents to `/api/sms/send`.    |

At least one of `TWILIO_MESSAGING_SERVICE_SID` / `TWILIO_FROM_NUMBER` must be
present. A Messaging Service is strongly preferred.

Non-secret `vars` (in `wrangler.jsonc`): `BUSINESS_NAME`, `SUPPORT_PHONE`,
`SUPPORT_EMAIL`, and optional `PUBLIC_BASE_URL` (absolute origin used to build
the Twilio `StatusCallback`; if unset it's derived from the request origin).

For local dev / tests, copy `.dev.vars.example` → `.dev.vars` (git-ignored).

### Point Twilio at the webhooks

In the Twilio Console, set the number's (or Messaging Service's) webhooks to:

- Status callback → `https://<your-host>/webhooks/twilio/status`
- Inbound message → `https://<your-host>/webhooks/twilio/inbound`

---

## How the Document Engine calls the send endpoint

```bash
curl -X POST https://<your-host>/api/sms/send \
  -H "Authorization: Bearer $SMS_INTERNAL_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "to": "+15035551234",
    "template": "documents_ready",
    "vars": { "first_name": "Dana", "portal_url": "https://portal.trusteefriend.com/abc" },
    "matter_id": "M-12345"
  }'
```

Responses: `202` queued (`{ status, sid }`), `200` suppressed
(`{ status: "suppressed", reason: "opted_out" }`), `400` bad number / unknown
template / missing var, `401` bad bearer, `429` rate-limited, `502` Twilio error.

---

## ⚠ Production readiness: 10DLC and consent boundaries

- **A2P 10DLC.** This Worker assumes the Twilio number plus the A2P 10DLC brand
  and campaign registration are completed in the Console. **Unregistered US
  traffic gets carrier-filtered** — do not treat this Worker as production-ready
  until 10DLC is approved.
- **Consent is out of scope here.** Consent (opt-in) is assumed to be gathered
  **upstream at intake**. This Worker *enforces* opt-out (STOP/START + the
  `sms_optout` table) but does **not** manage the original opt-in record. This is
  **not** full TCPA consent management.
- **Template classification.** The transactional-vs-promotional label on each
  template has legal consequences and must be confirmed by a human. See the
  ⚠ flag on `signing_reminder` above.

---

## Explicitly out of scope (v1)

Promotional / bulk campaigns, audience lists, scheduling; a staff-facing inbox
or reply UI; MMS / media; D1-editable template content (templates stay in code);
consent-capture UI.

---

## Testing

```bash
npm test          # vitest (Workers pool)
npm run typecheck # tsc --noEmit
```

Covered:

- **Signature validator** passes on a known-good Twilio example vector and fails
  on a tampered signature / tampered parameter / missing header
  (`test/signature.spec.ts`).
- **Suppression**: `send` to an opted-out number returns `suppressed` and never
  calls Twilio; inbound `STOP` then `send` returns `suppressed`.
- **Opt-in**: inbound `START` removes the opt-out.
- **Validation**: unknown template → `400`; non-E.164 → `400`; bad bearer →
  `401`.
- **Send (integration-style)**: a valid `send` returns a `queued` sid and writes
  an `sms_log` row, with Twilio mocked at the `fetch` boundary. To exercise real
  Twilio test credentials, set them in `.dev.vars` and point a send at Twilio's
  [magic test numbers](https://www.twilio.com/docs/iam/test-credentials).
- **Status callbacks** update the matching `sms_log` row.

**Manual acceptance:** point a real Twilio number's status + inbound webhooks at
a deployed preview and confirm status transitions and inbound keywords land in
`sms_log` / `sms_optout`.
