# Relay · Request approvals

[Open the live demo](https://relay-request-desk.vercel.app) · [Watch the captioned walkthrough](https://relay-request-desk.vercel.app/walkthrough.mp4) · [Check the acceptance criteria](VERIFICATION.md)

A marketing team wants a new lead capture form for a webinar. Who can submit the request? Who signed off? What did they agree to? Relay keeps the original request, the decision and its history together.

![Creator dashboard with six sample requests, search and status filters](public/dashboard.png)

## Try one request

1. Choose **Maya Chen · Creator** and open **New request → Start from notes**. Paste “Please approve a new lead capture form for the webinar campaign.” Select **Fill fields**.
2. Check the suggestion, edit the title and **Save draft**. Switch to the reviewer if you want to confirm the draft is private.
3. As Maya, open the draft and **Submit** it. Select **Switch to reviewer → View pending**.
4. As Leo, open the same request. Add a decision note and approve or reject. Switch back to Maya to see the decision and timestamp.

The public demo uses two sample identities. Anyone in the same browser workspace can switch roles. Use fictional data. A fresh workspace starts with six requests. Leo sees five because the sixth is a draft. The workspace cookie lasts eight hours. Expiration does not delete database rows.

## Run locally

Use Node.js 24 and npm. No external accounts are needed for the in-memory demo.

```sh
npm ci
npm run dev -- --hostname 127.0.0.1
```

Open [localhost on port 3000](http://127.0.0.1:3000). An unconfigured local instance uses a first-sentence parser. The UI labels this mode. Restarting the server resets in-memory data.

To verify a clean checkout, stop the development server and run the following without a configured database.

```sh
npm test
npm run build
node smoke.mjs
```

The smoke test starts its own production server on port 3133 and stops it when complete. To serve the build yourself, run `npm start`.

## How the workflow works

| Starting status | Actor | Action | Result |
| --- | --- | --- | --- |
| Draft | Owner | Submit | Submitted |
| Draft or Submitted | Owner | Cancel | Cancelled |
| Submitted | Reviewer | Approve | Approved |
| Submitted | Reviewer | Reject | Rejected |

Withdrawal is allowed until a decision. Rejection closes the request. This interprets the PRD's cancellation rule as withdrawal before review is complete. Resubmission and editing saved drafts are outside this version.

- [Workflow rules](lib/workflow.ts) drive the buttons and the server checks. The server resolves the role from the [signed session](lib/session.ts). A client cannot supply an owner or a status when creating a request.
- [Next.js route handlers](app/api/requests/route.ts) validate JSON with Zod. [Storage](lib/store.ts) scopes queries to a workspace. A conditional PostgreSQL update checks the previous status and appends a JSONB history event in the same write. If two reviewers race, only one decision succeeds.
- [AI extraction](lib/extract.ts) runs a pinned, quantized [FLAN-T5 Base](https://huggingface.co/Xenova/flan-t5-base) model through Transformers.js. It suggests a title from the first 900 characters and preserves the notes as the description. A vocabulary check rejects unfamiliar words and excessive repetition. After a second unsuccessful prompt the app shows the first sentence for review. These checks cannot guarantee meaning. A person must still check the draft, save it and submit it.

## Configuration

Copy `.env.example` to `.env.local` for a configured environment. Keep these values server-side. Run [schema.sql](schema.sql) in a dedicated PostgreSQL database before connecting. The server needs table-owner privileges with the supplied row-level security configuration.

| Mode | Variables and behavior |
| --- | --- |
| Local demo | Leave all variables empty. Data lives in the current process. |
| Public Supabase demo | The Vercel Supabase integration provides `POSTGRES_URL` and `POSTGRES_PASSWORD`. Leave the private-mode variables below empty. The password derives a separate demo signing key. |
| Private evaluation | Set `DATABASE_URL` to a TLS PostgreSQL connection string, plus `SESSION_SECRET` (at least 32 random bytes), `CREATOR_PASSWORD` and `REVIEWER_PASSWORD`. Both identities share one workspace and require passwords. |

Database mode loads model weights on first use into temporary server storage (about 275 MB). Cold starts can take a minute. No paid AI endpoint is used. The database caps extraction at 10 calls per workspace and 80 overall per UTC day. Manual drafting remains available.

## HTTP interface

Use JSON and retain the session cookies. Requests go to `/api/requests`.

| Method | Body or query | Purpose |
| --- | --- | --- |
| PUT | `account` equal to `maya` or `leo`, plus `password` (empty string for demo) | Sign in |
| GET | None | Current identity and visible requests |
| POST ?extract | `notes` (1–2,000 characters) | Suggest editable fields without saving |
| POST | `title` (1–120), `description` (1–2,000) | Create a draft, HTTP 201 |
| PATCH | `id` (UUID), `action` from the table above, optional `note` (up to 400 characters) | Apply a transition |
| DELETE | `{}` | Sign out |

Errors include an `error` message. Schema failures include field details. The API distinguishes malformed JSON (400), missing authentication (401), forbidden actions (403), missing records (404), conflicting transitions (409), invalid fields (422) and extraction limits (429).

## Before using real customer data

Replace the fixed identities with managed authentication, enforce membership per workspace, and define a retention policy for expired demos. The current list endpoint loads a workspace at once. Larger queues would benefit from indexed filtering and cursor pagination.
