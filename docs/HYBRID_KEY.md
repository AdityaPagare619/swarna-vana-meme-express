# Hybrid key model (27 Dec 2026, Aditya's call)

Judges get live voices with zero friction; burn is bounded; power users
bring their own key for unlimited.

> **Current deploy state (29 Dec 2026):** the hosted key/env below are set
> on the **test** Vercel project (https://swarna-adhuri-test.vercel.app)
> only. The **main** project (https://swarna-meme-express.vercel.app) does
> not have them yet and therefore plays scripted (mock); setting the three
> env vars on main + redeploying is the pending manual step. Do not claim
> hosted-live on main until that is done and verified. BYOK goes live on
> either link.

## Payers
- **Host** — `SARVAM_API_KEY` + `SARVAM_MODE=live` in Vercel env only.
  Pays for keyless visitors, subject to caps below.
- **BYOK** — visitor's `X-Sarvam-Api-Key` header. Bypasses ALL host caps
  (their credits), including guard.ts INR caps.
- **None** — no keys: honest scripted/mock journey.

## Host caps (env-configurable)
| Ceiling | Default | Env |
|---|---|---|
| Per-IP rate | 15 live calls/min | `SVE_CAP_IP_PER_MIN` |
| Per-session | 40 live turns | `SVE_CAP_SESSION_TURNS` |
| Global daily | 600 live turns | `SVE_CAP_DAILY_TURNS` |
| Voice clone | counts 5 turns | — |
| INR backstop | ₹15/session, ₹150/day (guard.ts) | `SARVAM_SESSION_CAP_INR`, `SARVAM_DAILY_CAP_INR` |

Session count: HMAC-signed `sve_cap` cookie (stateless across serverless
instances; secret = `SVE_CAP_SECRET` or host key). IP window + daily
counter: per-instance in-memory — worst case ceilings multiply by warm
instances; INR backstop + Sarvam credit balance bound total spend.

## Cap exceeded
Request degrades to scripted fallback for that call (never fake live,
never error wall). Response carries `capped:true, capReason, message:
"Live limit reached — add your key for unlimited"`. Status bar shows
`● Live (host)` / `● Live (your key)` / capped / scripted from health.

## Vercel env to set
`SARVAM_API_KEY` (host key), `SARVAM_MODE=live`, `SARVAM_REQUIRE_KEY=false`.
Optional cap overrides above.
