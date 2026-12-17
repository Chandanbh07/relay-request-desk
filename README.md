# Relay — request desk

Next.js App Router, TypeScript, Zod and PostgreSQL. Run with Node 24 and npm.

## Local review

```sh
npm ci
npm test
npm run dev -- --hostname 127.0.0.1
```

Open http://127.0.0.1:3000. For a production build use `npm run build` followed by `npm start -- --hostname 127.0.0.1`.

Leave the environment empty for the local demo. The first visit signs in as Maya (Creator). Select **New request**, type the required fields or use **Start from notes**, then save. Open the first row and submit. Click the account in the header to switch to Leo (Reviewer), open the submitted item and approve or reject. Switch back to see the decision. Try cancelling a separate draft. Cards filter by status. Search matches titles and descriptions.

Sample data lives in one server process and resets on restart. Demo accounts deliberately allow switching without passwords. Keep demo mode on loopback. Never expose it with a real API key.

## Optional services

Copy .env.example to .env.local and restart after changes. Variables are server-only.

- DATABASE_URL is a PostgreSQL connection string. Run schema.sql once in Supabase SQL Editor or psql. Use a TLS connection and the table owner on the server. Row-level security blocks ordinary client roles. No sample rows are inserted. The adapter disables prepared statements for transaction poolers.
- Set SESSION_SECRET to a random 32-byte or longer secret and set independent CREATOR_PASSWORD and REVIEWER_PASSWORD values. Setting any of these or DATABASE_URL disables passwordless switching. The two fixed accounts are for evaluation. For a public service use managed identity, rate limits, session revocation and a least-privileged database role.
- OPENAI_API_KEY enables structured extraction through Chat Completions. OPENAI_MODEL defaults to gpt-4o-mini. Only use notes suitable for sending to the provider. Without a key the local parser copies notes and takes the first sentence as the title. Review any truncation before saving. Extraction cannot change workflow state.

## Design and API

app/page.tsx renders the responsive workspace. app/api/requests/route.ts validates JSON, resolves the signed HttpOnly session and maps errors to HTTP responses. lib/workflow.ts owns field schemas and transitions. lib/store.ts selects memory or PostgreSQL. Conditional writes check the old status so concurrent decisions cannot overwrite one another. The small dataset is read in full and filtered server-side. Add indexed queries and pagination for larger teams.

All methods use /api/requests. Send application/json for mutations and retain the session cookie.

| Method | Input and result |
| --- | --- |
| PUT | account (maya or leo) and password (empty string for demo) establish an eight-hour cookie |
| GET | Current account and visible items, or an anonymous bootstrap response |
| POST | title (1–120), description (1–2000) create an owned Draft, HTTP 201 |
| POST ?extract | notes (1–4000) return editable fields after Zod validation |
| PATCH | id (UUID) and action (Submit, Cancel, Approve or Reject) return the updated item |

Creators see their own items, submit Drafts and cancel Drafts or Submitted items. Reviewers see non-drafts and decide only Submitted items. Approved, Rejected and Cancelled are final. This interprets cancellation before approval as withdrawal before a decision. No draft editing after save is assumed.

Malformed JSON returns 400, missing authentication 401, forbidden actions 403, missing requests 404, transition conflicts 409 and schema errors 422. Validation errors include fields. The test suite covers all 40 role/status/action combinations plus ownership and invalid fields.

After building in demo mode, run `node smoke.mjs` to exercise the HTTP API on loopback port 3133. The test starts and stops its own server.
