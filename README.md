# Relay — request desk

[Launch demo](https://relay-request-desk.vercel.app) · [Watch the 69-second walkthrough](https://relay-request-desk.vercel.app/walkthrough.mp4) · [Acceptance checks](VERIFICATION.md)

Next.js App Router, TypeScript, Zod and PostgreSQL. Run with Node 24 and npm.

## Local review

```sh
npm ci
npm test
npm run dev -- --hostname 127.0.0.1
```

Open http://127.0.0.1:3000. For a production build use `npm run build` followed by `npm start -- --hostname 127.0.0.1`.

Leave the environment empty for the interactive demo. Choose **Maya Chen · Creator**. Select **New request**, enter both fields or use **Start from notes**, then save. Open the first row and submit. Select **Switch to reviewer** and **View pending**. Open the request, enter an optional decision note, then approve or reject. Switch back and open the request to see the timeline. You can also withdraw a draft or a pending request. Search by title, description or short ID.

On the live site the Vercel Supabase integration provides POSTGRES_URL. Demo requests are stored in PostgreSQL, scoped to a random browser workspace, and visible through that workspace cookie for eight hours. Cookie expiry does not erase rows. Never enter sensitive data.

Demo sign-in intentionally supports either role without credentials. It is for sample data only. A separate cookie identifies each browser's workspace. When no database is connected, memory is process-local and capped at 300 workspaces with 100 items each. Cold starts, routing to a different instance, cookie expiry or eviction can reset the session or data. Use database mode for durable records.

## Optional services

Copy .env.example to .env.local and restart after changes. Variables are server-only.

- DATABASE_URL is a PostgreSQL connection string. Run schema.sql once in Supabase SQL Editor or psql. Use a TLS connection and the table owner on the server. Row-level security blocks ordinary client roles. No sample rows are inserted. The adapter disables prepared statements for transaction poolers.
- Set SESSION_SECRET to a random 32-byte or longer secret and set independent CREATOR_PASSWORD and REVIEWER_PASSWORD values. Setting any of these or DATABASE_URL disables passwordless switching. The two fixed accounts are for evaluation. For a public service use managed identity, rate limits, session revocation and a least-privileged database role.
- For the hosted demo use the Vercel Supabase integration (POSTGRES_URL and POSTGRES_PASSWORD) and run schema.sql in the project. Leave DATABASE_URL and all three authentication settings unset for the sample role picker. The application scopes all reads and conditional writes to the browser workspace. In this mode the signing key is derived from the server-only Supabase password with a dedicated HMAC context. Use separate SESSION_SECRET and password credentials for private deployments.
- With PostgreSQL connected and no external provider configured, Transformers.js runs [FLAN-T5 Base](https://huggingface.co/Xenova/flan-t5-base) on the Next.js server. The pinned 8-bit model downloads to temporary storage on cold start (about 275 MB). It proposes a title from the first 900 characters, retries with a second prompt if wording checks fail, and preserves up to 2,000 characters of source notes as the description. Rejected suggestions fall back to the first sentence with a review notice. Zod validates the draft before it reaches the browser. A human must check meaning and amounts. Without a database or session secret, local demo mode uses a simple parser.
- Relay uses the server-side model only. It never calls a paid AI API. SQL counters allow ten extraction calls per workspace and eighty across this app per UTC day. Hosting and database usage remain subject to free plan quotas.

## Demo data

A new or empty browser workspace gets six sample requests on first dashboard load. The creator sees two submitted, one draft, one approved, one rejected and one cancelled. The reviewer sees five because drafts are private. A transaction lock prevents duplicate initialization on concurrent loads. Returning visitors keep their existing non-empty workspace.

## Design and API

app/page.tsx renders the responsive workspace. app/api/requests/route.ts validates JSON, resolves the signed HttpOnly session and maps errors to HTTP responses. lib/workflow.ts owns field schemas and transitions. lib/store.ts selects memory or PostgreSQL. Each request has an ordered history of actors, timestamps, statuses and notes. Run schema.sql again on older databases to add the history column. Conditional writes append events atomically and check the old status so concurrent decisions cannot overwrite one another. Each workspace is read in full and filtered server-side. Add indexed queries and pagination for larger teams.

All methods use /api/requests. Send application/json for mutations and retain the session cookie.

| Method | Input and result |
| --- | --- |
| PUT | account (maya or leo) and password (empty string for demo) establish an eight-hour cookie |
| DELETE | Send {} to sign out |
| GET | Current account and visible items, or an anonymous bootstrap response |
| POST | title (1–120), description (1–2000) create an owned Draft, HTTP 201 |
| POST ?extract | notes (1–4000) return editable fields after Zod validation |
| PATCH | id (UUID) and action (Submit, Cancel, Approve or Reject) with optional note (400 characters) return the updated item |

Creators see their own items, submit Drafts and cancel Drafts or Submitted items. Reviewers see non-drafts and decide only Submitted items. Approved, Rejected and Cancelled are final. This interprets cancellation before approval as withdrawal before a decision. No draft editing after save is assumed.

Malformed JSON returns 400, missing authentication 401, forbidden actions 403, missing requests 404, transition conflicts 409 and schema errors 422. Validation errors include fields. See [verification notes](VERIFICATION.md) for acceptance criteria. The test suite covers all 40 role/status/action combinations plus ownership and invalid fields.

After building in demo mode, run `node smoke.mjs` to exercise the HTTP API on loopback port 3133. The test starts and stops its own server.

