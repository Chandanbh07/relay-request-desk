# Acceptance checks

## Assignment PRD

| Requirement | How to verify | Evidence |
| --- | --- | --- |
| Creator creates a draft | Send title and description via POST. Whitespace, missing or extra fields must fail. | test.mjs and smoke.mjs |
| Creator submits only a draft | Submit twice. The second PATCH must return 409. | smoke.mjs |
| Reviewers approve or reject only submitted items | Try approval as a creator, then sign in as Leo. Drafts are hidden from the reviewer. | smoke.mjs |
| Creator cancels before a decision | Cancel both a draft and a submitted request. Try cancelling an approved request. | smoke.mjs |
| Role and ownership enforcement | Try all 40 role, state and action combinations. Try submitting as another creator. | test.mjs |
| API retrieval and errors | GET returns the caller's visible items. Check 401, 403, 409 and 422 responses and JSON errors. | smoke.mjs |
| No infrastructure required | Use Node 24 and npm ci, npm test, npm run build and node smoke.mjs. | No external keys required |
| Separation of concerns | Route handlers handle HTTP. Zod and transition rules live in lib/workflow.ts. Persistence lives in lib/store.ts. | Source review |

## Additional checks

- Local PostgreSQL integration used a fresh schema and the production app. A wrong password returned 401. Simultaneous approval and rejection yielded one 200 and one 409. The final JSONB history contained exactly three events including the decision note.
- Passwordless demo workspaces are separate per browser. Signing out clears the account session. It preserves the demo workspace for the next role.
- The extraction route accepts notes and validates its structured draft with Zod. Review the two fields before saving. The deployed demo uses FLAN-T5 Base for title generation and preserves source notes as the description. Confirm that the response contains a model name and review flag. No paid AI provider is used.
- Rejected requests are treated as final. The PRD says creators can cancel before approval but does not specify a post-rejection workflow. This implementation allows withdrawal until review is complete.

## Design tradeoffs

1. Why check permissions in the API? A client can send an action even if the UI hides its button.
2. How are races handled? A conditional SQL update changes status and appends history only when the previous status still matches. A stale decision returns 409.
3. How would this scale? Replace the fixed user list with managed authentication, filter and paginate in SQL, index ownership and status, and rate-limit sign-in. Extraction already has database-backed quotas.


## Live verification

Testing included creating a request over HTTPS, approving it from the reviewer account and checking the saved status and three events directly in Supabase.



## Invitation deliverables

| Check | What to inspect |
| --- | --- |
| Next.js App Router and strict TypeScript | [Route handlers](app/api/requests/route.ts), [tsconfig](tsconfig.json) and a successful production build |
| Supabase PostgreSQL | The [schema](schema.sql) stores requests and JSONB history. The demo scopes reads and writes to the current browser workspace. |
| Structured extraction | Try the webinar example in the [README](README.md). Inspect the title, unchanged description, model and review flag before saving. |
| Responsive layout | Dashboard and new request dialog checked at widths of 360, 390, 768 and 1,200 CSS pixels. |
| Public delivery | [Hosted app](https://relay-request-desk.vercel.app) and [screen recording](https://relay-request-desk.vercel.app/walkthrough.mp4) |

The captions occupy a separate area below the recorded browser. A wait during saving was shortened. The reviewer note about routing leads to a CRM is an instruction for the team. Relay records the note and does not send leads to an external system.
