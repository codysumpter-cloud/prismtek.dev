# Buddy WebUI account stack

## Intent / product spec

Convert the forked Hermes WebUI concept into a Prismtek-native BeMore Buddy WebUI.

Users should be able to create or sign into a Prismtek account, automatically receive a private Buddy profile, and chat with that Buddy in an account-scoped web UI. The product language should be BeMore Buddy / Buddy WebUI rather than Hermes Agent, while retaining the Hermes WebUI intent: persistent sessions, useful companion behavior, private context, and a path toward deeper tools, skills, workspace, schedules, and memory.

## Implementation / tech spec

This wedge adds the first full account-backed Buddy stack inside `prismtek-site`:

- `public/buddy/index.html`: Buddy WebUI page.
- `functions/api/buddy.js`: account-scoped Buddy API.
- `tests/buddy-webui.test.mjs`: account/privacy regression test.

The API contract is:

- `GET /api/buddy` requires the existing `prismtek_account_session` cookie.
- If the signed-in account has no Buddy, the API creates one automatically.
- Buddy profile records are keyed by `account_id`.
- Buddy chat sessions are keyed by `account_id`, `buddy_id`, and `session_id`.
- Buddy messages are keyed by `account_id`, `buddy_id`, and `session_id`.
- Guests receive `401` and the WebUI sends them to `/my-account/`.

The Buddy WebUI lets a signed-in user:

- load their private Buddy
- edit Buddy name and role
- start a new private Buddy chat
- send messages
- reload persisted account-scoped chat history

Live model replies use configured Workers AI or NVIDIA chat transport. If no model transport is configured, the API still creates and persists the private Buddy and replies with a clear fallback message.

## Privacy / safety boundary

This PR does not expose a raw Hermes Agent process to the public web. It creates a BeMore Buddy adapter layer that enforces Prismtek account ownership before any Buddy profile or chat state is read or written.

Future Hermes runtime integration should connect behind this adapter, not directly from public browser code. Raw Hermes memory, local files, provider secrets, and agent runtime state must stay server-side and account-scoped.

## Verification / test plan

Run:

```bash
npm ci
npm run check
npm run build
npm test
```

Manual verification:

1. Create or sign into a Prismtek account at `/my-account/`.
2. Open `/buddy/`.
3. Confirm a Buddy is created for the account.
4. Rename the Buddy and refresh; confirm the name persists.
5. Send a chat message and refresh; confirm the private history persists.
6. Sign out and open `/buddy/`; confirm the locked account screen appears.
7. Sign in as another account and confirm the first account's Buddy state is not visible.

## Rollback

Revert this PR to remove:

- `public/buddy/index.html`
- `functions/api/buddy.js`
- `tests/buddy-webui.test.mjs`
- this spec document

Existing Prismtek account, arcade, Memory Wall, public BMO chat, and builder routes remain unaffected by rollback.
