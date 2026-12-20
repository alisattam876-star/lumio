# Lumio

A bilingual Arabic/English, light-first workspace concept for adults aged 18+.

## Current release

- Arabic and English interface with RTL/LTR switching.
- Light and dark themes.
- Six workspace areas: assistant, writing, research, images/design, files/PDF, and coding.
- Server-side date-of-birth threshold check.
- Signed, HttpOnly, SameSite=Lax age cookie with a 12-hour lifetime.
- The date of birth is checked in memory only and is not stored.
- No user accounts, no chat database, no analytics, and no external AI requests.

**Important:** the AI chat route is intentionally disabled and returns `503 ai_disabled`. The Gemini key and Upstash credentials are not used in this preview. Prompts and file selections are not forwarded to an AI provider.

## Age-gate limitation

The current gate is a self-declaration: a visitor enters a date of birth and confirms they are 18+. Server-side validation prevents accidental client-side-only checks, but it does not prove the visitor's identity or make it impossible to submit a false date. It is not a substitute for independent age assurance where local law or a provider requires it. Before a public production launch, have the age-assurance and privacy design reviewed for each target region.

## Deploy with GitHub + Cloudflare Pages

1. In Cloudflare, open **Workers & Pages → Create → Pages → Connect to Git**.
2. Select `alisattam876-star/lumio`.
3. Build configuration:
   - Framework preset: **None**
   - Build command: leave empty
   - Build output directory: `.`
   - Production branch: `main`
4. In **Settings → Variables and Secrets**, add a secret named `AGE_GATE_SECRET` with a cryptographically random value of at least 32 characters. Never commit it to GitHub.
5. Deploy. New commits pushed to `main` trigger deployments.

Keep the `functions/` directory at the repository root; Pages uses it for the API routes.

## Routes

- `POST /api/age-check` — validates the minimum age and issues a signed cookie.
- `GET /api/age-status` — checks the cookie.
- `POST /api/age-logout` — clears the cookie.
- `POST /api/chat` — age-gated placeholder; returns `503 ai_disabled`.

## Before connecting Gemini

The Gemini API Additional Terms say the API user/developer must be 18 or older and that API clients must not be directed to, or likely to be accessed by, people under 18. Making a site 18+ does not change the developer's age or independently verify every visitor. A qualified adult operator must review the current provider terms, regional availability, business-use conditions, privacy obligations and age-assurance requirements before any provider credentials are added. Keep all provider keys in Cloudflare secrets, never in browser JavaScript or GitHub.

## Privacy

- Date of birth is not saved.
- This preview does not create accounts.
- Prompts and attached-file selections are not sent to an AI service.
- Theme choice is stored locally in the browser only.
