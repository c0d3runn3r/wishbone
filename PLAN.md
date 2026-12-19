# Wishbone plan (rev 3, 2026-12-19)

Integrations are out of the core flow and come later via `integration_outbox`; the first will be an inbox item in the company's ops app when something needs the product owner's decision.

## Sign-in (federated)
Wishbone signs people in through the company's existing identity provider (the one its other internal apps use), so there are no Wishbone passwords.
- **Protocol:** an OIDC authorization-code flow with PKCE by default; SAML is supported behind the same interface. Providers are rows in `auth_providers`, and secrets live in the environment.
- **Matching people:** a person is matched by (provider, subject) in `identities`, never by email. On first sign-in Wishbone creates the person; email and name are refreshed from claims on every sign-in.
- **Roles:** admin can come from an IdP group claim (via `claim_map.adminGroup`) or be set in Wishbone. Product owner and developer stay Wishbone-side, per product.
- **Sessions:** server-side, in `sessions`. People removed at the IdP are refused at their next sign-in, and their sessions expire.
- **Local dev:** a dev-only stub provider. It is never enabled in production.

**Needed from the owner about the identity provider:**
1. Protocol: OIDC or SAML. If OIDC: issuer URL and discovery document; if SAML: IdP metadata URL.
2. How to register Wishbone as a client: who does it, and which redirect URI(s) and scopes.
3. Claims: the stable user ID (`sub`?), and whether `email`, `name` and groups/roles are included.
4. Is there a group or role for Wishbone admins, and for limiting who can sign in at all?
5. Logout: do the other apps use single logout or a front-/back-channel logout?
6. Do the other apps already link users to these identities? If so, the same ID lets a future inbox integration address the right person.

## Roles
- **Requester:** anyone signed in through the identity provider. Sees their own requests and the latest status.
- **Product owner:** one per product (`products.owner_id`). Makes the final call.
- **Developers:** named per product (`product_developers`).
- **Admin:** registers products (`people.is_admin`).

## Flow
1. **Submitted:** title, one freeform request, how much the requester cares (1–10), attachments.
2. **Researched → Evaluated:** an AI pass every ~5 min (pg-boss `ai.sweep`) researches the request, then writes a Recommendation. Verdicts: Approve, Decline, Already exists, Needs info. It cites past owner decisions as precedent. AI never answers the requester and never approves.
3. **Owner at Evaluated:** comments in the Discussion, then Approve, Return for comment or Reject. Each is logged in `owner_decisions`, the answer log that later evaluations use as precedent.
   - **Approve** → Approved. Claude reads the whole Discussion. Wishbone shows a one-line prompt to paste into a Claude Code session on the product's repo ("I just approved FR-118 in Wishbone. Read it, including the discussion, then build mocks and post them to Wishbone as round 1.").
   - **Return for comment** → to the requester (back to Submitted) or to Claude for more research.
   - **Reject** → Declined. The requester is told why automatically and may ask once for reconsideration.
4. **Mocks:** Claude Code builds mocks in the repo and posts them to Wishbone as a round (one or more variants). Wishbone hosts them and the owner reviews (see Mock hosting). The owner then copies either a "next round" prompt or, on Approve, a "build it" prompt naming the approved variant. Building happens in Claude Code, never in Wishbone.
5. **In progress:** batched into a Release.
6. **Shipped:** set only when its release goes live, by the version check (`release.version-check`) or a person marking it live.

## Mock hosting
- **Serving:** each variant is static files at `/m/FR-118/r1/a/` on the mocks host. Two settings: `APP_URL` and `MOCKS_URL`. They must be different hostnames, so mock scripts can't read Wishbone's pages or session. The session cookie is host-only (no `Domain`), and state-changing requests need a CSRF token, since the two hosts may share a parent domain.
- **Review bar:** Wishbone injects a full-width bar into every HTML page it serves. Mocks put `<!-- wishbone:bar -->` first in `<body>`; if it's missing, the server inserts the bar right after `<body>`. Its styles and ids are prefixed `wb-` and it reserves 48px at the top.
- **Bar tools:** round picker, variant tabs, Comment (click to pin, drag to box), comment list, requester access, Next round, Approve.
- **Mock comments:** each is pinned to an element id plus an offset, so it survives layout changes. Owner comments are addressed to Claude or to the requester; requester comments go to the owner. Shown as one compact line each: name, addressee, text, time. No avatars.
- **Requester access:** locked by default. The owner sends a round to the requester for comment (they're emailed a link) and locks it again when done. Locked requesters can view but not comment.
- **Claude's side:** a Wishbone MCP server. Claude Code uses it to read the request and Discussion, read mock comments, and post rounds. Claude Code signs in with OAuth through Wishbone's own sign-in (the company identity provider); no stored tokens.

## Screens
- **App shell:** gear icon (settings) and avatar menu at top right; themes; light, dark and system mode.
- **Inbox:** tabular; product name in plain text.
- **Request page:** "Product │ Title"; meta line "FR-118 · Filed by … · date/time"; one continuous bar of 7 steps (Submitted, Researched, Evaluated, Approved, Mocks, In progress, Shipped; check marks, current step bold, red when Declined); no followers; the freeform request with care pips and attachments; Recommendation card ("Recommendation: ✓ Approve" as plain text, summary, Fit/Value/Risk out of 5 in a fold-out, no Effort); below it **Discussion**, the only comment area: one flat list of messages (name, text, time; no threads, replies, quotes or addressees) with decisions inline, then a frameless message box with a send button (Enter sends, Shift+Enter for a new line) and Approve, Return for comment, Reject; Mocks card listing rounds; collapsed log. Single column, no right rail.
- **Mock review:** the hosted mock under the injected review bar (mock 3).

## Open
- Merging duplicates (`requests.merged_into_id` is a placeholder).
- Screens not yet reviewed: queue, products, release, filing.
- The exact look of the company's other internal apps: colors here are placeholders. I need screenshots or their theme tokens.
