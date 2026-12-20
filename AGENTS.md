# Project notes

freecode reads this file before every change. Add anything it should always remember about this project.

Christmas Friend 2026 — Agent Project Memory & Operating Brief
Purpose: This is the canonical, persistent project brief for any coding agent working on Christmas Friend 2026. Read it before making changes and keep its requirements in force throughout the project.

Last consolidated: 15 December 2026 (earlier platform brief)
Last updated: 16 December 2026 (locked backend/auth decisions; refined single-group frontend built; Supabase migrations 0001 + 0002 applied to development; API and browser E2E suites passing against an isolated `test-` room)

## Locked decisions (latest — supersede any conflicting older text below)

- **Single private group:** the product is now a private Christmas website for the group **“Aliyan maar and Aliyathikal”** only. Room creation, invite codes, and multi-room joining flows are removed from the product. Landing page = `/`; participant room + gift reveal = `/room`. Sections 1–5 below are the earlier platform brief and are superseded where they mention creating circles/rooms, invitation links, `/join`, `/create`, or public organiser login.
- **Frontend UI is already built:** the refined single-group frontend (compact landing page, participant room, gift reveal, discreet organiser studio, creator credit from the real photo) exists in `app/`, `components/`, and `lib/services/`. Do not rebuild or redesign these existing UI components while wiring the backend; preserve them and swap data access behind the service layer. Do not touch existing UI components during backend steps unless a task explicitly asks for it.
- **Organiser authentication (decided by Surya, 16 December 2026):** organiser (Surya) unlocks the discreet, unlinked `/northstar` route with the server-only `ORGANIZER_PASSPHRASE`. The server verifies the passphrase (constant-time comparison) and on success issues a **signed HttpOnly server cookie signed using `SESSION_SECRET`** (HttpOnly, `SameSite=Strict`, `Secure` on HTTPS, short-lived, cleared on logout). Organiser auth is entirely separate from participant identity; every organiser endpoint must verify the organiser cookie server-side on every privileged operation (hiding `/northstar` is not authentication). **Do NOT use Supabase Auth magic links and do NOT use SMTP.** Participant identity is the HttpOnly participant session cookie (`cf_participant`) only; the one-time recovery-code flow was removed on 16 December 2026.
- **Supabase is strictly server-only (decided):** Supabase is accessed only from Next.js server code (route handlers / server-only modules) using `SUPABASE_URL` and `SUPABASE_SECRET_KEY`. There is **no browser Supabase client** and **no `NEXT_PUBLIC_SUPABASE_*` variables** — do not add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, or any publishable/anon key. Never import the Supabase client into a Client Component and never ship `SUPABASE_SECRET_KEY` to the browser.
- **Environment variable inventory (7 variables, matching `.env.example`):** `NEXT_PUBLIC_SITE_URL` (public, site origin), `SUPABASE_URL` (server-only project URL), `SUPABASE_SECRET_KEY` (server-only, highly sensitive), `SESSION_SECRET` (server-only; signs the organiser session cookie; 32+ random bytes), `PARTICIPANT_RECOVERY_HMAC_KEY` (server-only; still used by `getRecoveryKey()` to hash the random unused join hash; 32+ random bytes), `RATE_LIMIT_SALT` (server-only; salts IP hashes for rate limiting; 16+ random bytes), `ORGANIZER_PASSPHRASE` (server-only; unlocks `/northstar`). `.env.local` is gitignored; `.env.example` holds safe placeholders only. Never print secret values or ask for them in chat.
- **Current backend state (16 December 2026, Supabase backend verified):** the API routes under `app/api/**` and the server modules (`lib/server/store.ts`, `lib/server/rate-limit.ts`) now use the strictly server-only Supabase client in `lib/server/supabase.ts` (`SUPABASE_URL` + `SUPABASE_SECRET_KEY`, `server-only` guard, auth persistence/refresh disabled); the `.data/store.json` file store is no longer used. The organiser cookie `cf_organizer` is a signed token `v1.<sessionId>.<expiresAt>.<hmacSha256>` (HMAC with `SESSION_SECRET`, expiry + constant-time check); the session id is stored server-side only as SHA-256 in `organizer_sessions` and revoked on logout. The reviewed schema is `supabase/migrations/0001_initial_schema.sql` (PostgreSQL 17: `rooms`, `participants`, `participant_sessions`, `organizer_sessions`, `constraints`, `assignments`, `rate_limits`; RLS enabled with zero client policies; `REVOKE ALL` from `PUBLIC`, `anon`, `authenticated`; least-privilege grants to `service_role` only; immutability triggers post-finalisation with only two exceptions — recovery-hash rotation and one-time `assignments.revealed_at` stamping; atomic RPCs `ensure_room`, `join_group`, `rotate_recovery`, `finalize_room_draw`, `rate_limit_hit/peek/clear`; `service_role`-only `purge_test_room` for `test-...` slugs only). `@supabase/supabase-js`, `zod`, and `server-only` are installed. **Both migrations are applied** to the development project (`xtjzdrruiqtedpuisuwn`): `0001_initial_schema.sql` plus `0002_fix_child_immutability_guard.sql` (per-table branches in `finalised_room_child_immutability_guard()` so `NEW.recovery_code_hash` is only read on `participants` and `NEW.revealed_at` only on `assignments`; fixes stamping `revealed_at` failing with 42703). `verify-api.mjs` (in the agent temp folder) tests against the Supabase-backed server and requires it to be started with `CHRISTMAS_FRIEND_ROOM_SLUG=test-...` (test-only override, validated `^[a-z0-9-]{1,80}$`, never set in `.env.local`/production), never touches the real room, and purges its test rooms and rate-limit rows afterwards; it passes 310/310. `e2e-single-group.mjs` (same temp folder, using `cdp.mjs` against headless Chrome on CDP port 9333) runs the full single-group browser flow (join 4 test participants, `/room` waiting state, `/northstar` login, close registration, fixed + forbidden rules, draw, DB mapping check, gift reveal + static revisit, unseated `/room`, organiser logout, creator credit, zero horizontal overflow, zero console/network errors) at desktop 1366×900 and mobile 390×844, purges the finalised `test-` room between viewports, and verifies cleanup (test room rows, organiser sessions, new rate-limit rows, real room unchanged); it passes 352/352. `npm run lint`, `npm run typecheck`, and `npm run build` pass.
- **Plain-English UI overhaul (16 December 2026 — supersedes older wordy copy in Sections 2, 4, 5 and 13):**
  - **Banned wording in UI:** “circle”, “Christmas Circle”, “reserve your seat”, “claim your spot”, “already joined on another phone?”, “restore your seat”, “Something magical is being prepared...”, “How it works” sections, and all recovery-code / restore-seat flows (UI, modals, links, forms, API routes). Keep the premium forest-green/ivory/crimson/gold look, lightweight snowfall, gift unwrap animation, reduced-motion support, and organiser blindness.
  - **Landing `/`:** eyebrow `Christmas Friend 2026`, group name as the H1, one line `Type your name to join.`, bare `Your name` input + big `Join` button front and centre (no separate join page). With a valid `cf_participant` cookie show one obvious button (`Open Your Page` or `See Your Christmas Friend`) that goes to `/room`. If joining is closed and the visitor hasn’t joined, show `Joining is closed.`
  - **Participant `/room`:** `Hi, [Name]` + group name. Before the draw: plain status card with exactly `Waiting for everyone to join. Check back once the draw is done.` After the draw: big wrapped gift + `Open Gift` → unwrap animation → `Your Christmas Friend is` + recipient name. Below that: minimal `Joined (X)` heading + names list. Nothing else (no refresh chatter, no recovery links).
  - **Recovery removed:** `/api/recovery` and all recovery UI are deleted. Participant identity is the silent 180-day HttpOnly `cf_participant` cookie only. `join_group` still receives a random unused server-side `recovery_code_hash` (`hashRecoveryCode(randomToken(32), getRecoveryKey())`) so the 0001 constraints stay satisfied; that value is never shown to anyone. The DB column and `rotate_recovery` RPC remain unused.
  - **`/northstar` control board:** click-to-pair pill board — tap a participant as Giver, tap a second as Recipient, then choose `Must Get (Fixed)` or `Can’t Get (Blocked)`; tapping a selected pill deselects it; self-pairing is blocked. Active rules render as chips (`Giver → Recipient`, gold/emerald Fixed, crimson Blocked) with one-click `×` remove, and a live status pill shows `Ready to draw` or the exact conflict reason. Top controls: segmented Joining `Open / Closed` toggle (locked once finalised), and one-click `×` participant removal with a quick confirm before finalisation (rules/sessions referencing that person cascade; blocked once finalised). The organiser still never sees the assignment mapping.
  - **Creator credit:** prominent spotlight card using `public/suryanand.jpg` — 56–64px circular photo with gold ring `#D6B878`, `text-lg`–`text-xl` bolder typography, generous padding, clean on mobile and desktop.
- **Organiser rescue link (20 December 2026):** flagging that a friend cannot access their page is solved by an organiser-only one-time link, with **zero SQL migrations** (it reuses the deployed `rotate_recovery` RPC and `participants.recovery_code_hash` from 0001). Server module `lib/server/rescue-link.ts` mints/verifies a URL-safe token `v1.<base64url(JSON{pid,exp})>.<sig>` (48-hour expiry) whose HMAC-SHA256 (keyed with `PARTICIPANT_RECOVERY_HMAC_KEY`) covers `v1|${roomId}|${participantId}|${exp}|${currentRecoveryCodeHash}`. `POST /api/organizer/participants/[id]/rescue-link` (organiser cookie + same-origin check; allowed in `open`, `closed`, and `finalised`) returns `{ ok: true, url: "${origin}/rescue?t=..." }` and never returns assignment data. `POST /api/rescue` (same-origin check, IP rate limit via `rate_limit_hit`) accepts `{ token }`, verifies the HMAC with `timingSafeEqual`, rotates the hash to a fresh random value and inserts a fresh 180-day session via `rotate_recovery` (revoking old sessions; the link is immediately dead and race-safe), sets the HttpOnly `cf_participant` cookie identically to joining, and returns `{ ok: true }`; any invalid/expired/used token returns HTTP 400 with the exact message `This link has expired or was already used. Ask Surya for a new one.` Public `/rescue` is static and generic (`GET` never redeems or reads a name; `Cache-Control: no-store`; `robots: noindex, nofollow`): eyebrow `Christmas Friend 2026`, headline `Aliyan maar and Aliyathikal`, line `Tap below to open your page on this device.`, button `Open My Page` → `POST /api/rescue` → `/room`. `/northstar` roster has a compact `Copy Link` button per participant (visible in every room state, including `finalised`) that calls the organiser endpoint and copies the URL via `copyText`. Organiser blindness remains intact: no assignment mapping is ever generated or returned by these paths, and no participant name appears on `GET /rescue`.
- **Development DB note (20 December 2026):** the rescue-link feature was verified on the isolated `test-rescue` room (API/security checks + headless Chrome UI checks passed; real room snapshot unchanged). During that run the deployed development project was found to be missing `public.purge_test_room(text)` from PostgREST's schema cache even though it exists in `0001_initial_schema.sql`. If automated verification reports `Could not find the function public.purge_test_room(p_slug)`, re-apply only its `CREATE OR REPLACE FUNCTION` + `REVOKE`/`GRANT` `service_role` block from 0001 in the Supabase SQL Editor (never hand-edit tables). Because that room was already finalised, it cannot be deleted through REST (immutability triggers) and needs the restored RPC (or the same guarded SQL transaction) run from the Supabase SQL Editor to remove the `test-rescue` rows; test-created sessions and organiser sessions were already deleted.
- **Migration 0003 (organiser controls):** `supabase/migrations/0003_organizer_controls.sql` adds the idempotent `service_role`-only `remove_participant(p_room_id uuid, p_participant_id uuid)` RPC (locks the room, raises `ROOM_FINALISED` / `ROOM_NOT_FOUND` / `PARTICIPANT_NOT_FOUND`, deletes referencing constraints, sessions, then the participant). **Must be applied in the Supabase SQL Editor after 0001 and 0002** before participant removal works; 0001 + 0002 were already applied to development.
- **Migrations only:** do not create tables manually in the Supabase Table Editor; schema/RLS/grant/trigger/function changes go through reviewed, versioned SQL files under `supabase/migrations/`.

0. Rules for every agent working on this project
1. Read this file first at the beginning of every task or new coding session.
2. Treat this document as the source of truth for product requirements and previously agreed decisions. If the repository or live infrastructure differs, inspect and report the discrepancy rather than silently assuming either is correct.
3. Inspect before changing. Examine the existing repository, package manager, scripts, dependencies, routes, components, and configuration before editing. Preserve working code and configuration.
4. Implement the requested work in the repository. Do not respond with a tutorial or code snippets when you have the ability to make the changes directly.
5. Work in small, testable stages. Run relevant checks and report what was actually run and what passed or failed. Never claim a feature works without testing it.
6. Do not invent product decisions, participants, constraints, dates, domains, credentials, or infrastructure state. Ask only when a genuinely blocking decision is unresolved; otherwise use the decisions in this brief.
7. Keep the user informed with concise progress updates and clear next actions. The user prefers agents to do the implementation rather than asking them to write code manually.
8. Do not expose secrets in chat, prompts, source control, client bundles, screenshots, logs, URLs, browser storage, or participant-facing UI.
9. Security and privacy requirements are product requirements, not optional polish. Never weaken them to make a demo easier.
10. When a requirement is ambiguous, choose the safest implementation consistent with this brief and clearly document the assumption.
1. Product identity and purpose
Product name: Christmas Friend 2026
Product type: Private Christmas Secret Santa / “Christmas Friend” web application for a group of friends.
Organiser: Surya.

Friends join through a shared invitation link, register their names, and see who has joined. The organiser configures a small number of secret assignment constraints. The system generates all remaining assignments automatically while respecting those constraints.

The organiser does not want to manually enter every giver-to-recipient pairing. Only a few selected rules should be configured; all other valid assignments should be generated randomly.

The group is expected to be reasonably tech-savvy. Participants may inspect JavaScript, network requests, browser storage, URLs, and APIs. The system must therefore enforce privacy on the server and database, not merely hide information in the UI.
Product principles
- Make joining easy and the reveal memorable.
- Keep the draw fair, valid, and immutable after finalisation.
- Keep organiser constraints and the complete assignment mapping private.
- Make the experience polished, responsive, and reliable.
- Never silently violate a constraint or fabricate a successful draw.
- The organiser is also a normal participant and receives their own assignment.
2. Agreed participant experience and workflows
2.1 Landing page
Route: /

The landing page introduces the Christmas Friend experience and directs visitors to create or join a circle.

Approved hero copy from the frontend brief:

Headline: “Christmas is better when it's shared.”
Supporting text: “A little mystery. A little magic. A gift meant just for someone.”

Primary CTA: Create Your Christmas Circle
Secondary CTA: Join a Christmas Circle

The landing page should also explain the basic flow:
1. Create a circle.
2. Invite your friends.
3. Discover your Christmas Friend.
A final CTA may use: “Make this Christmas memorable.”

Keep the page focused rather than excessively long.
2.2 Creating a room
The organiser creates a room/event. The system creates a unique shareable invitation link.

The organiser must be authenticated before accessing organiser-only controls. The exact room-creation/authentication flow must be implemented with the agreed backend architecture, not simulated as secure client-side state.
2.3 Joining
Route: /join/[inviteCode]
- A friend opens the invitation link.
- They enter their name.
- The system validates the name and prevents duplicate participant names within the room, using a clearly defined normalisation policy.
- On successful registration, the participant is added to the room.
- Participants can see the participant list.
- Registration must have loading, success, validation, and error states.
- Do not collect participant email addresses as part of the currently proposed participant flow.
- Do not expose assignment information during joining.
A participant recovery mechanism is proposed in Section 9.
2.4 Participant room/dashboard
Route: /room/[roomId]

The participant dashboard should show:
- Welcome message.
- Room/circle name.
- Participant count.
- Participant list.
- Draw status.
Before the draw, show an elegant waiting state, for example: “Something magical is being prepared...”

Do not invent a countdown. Only show one if a real date/time has been configured.

After the draw is finalised, show a clear call to action to open the participant's gift/reveal.
2.5 Gift reveal
The reveal is a signature product moment and should receive particular visual care.
- Show a wrapped gift.
- User selects Unwrap Your Gift.
- Play a polished opening animation.
- Reveal the text “Your Christmas Friend is...” and then that participant's recipient name.
- Use a tasteful celebratory animation.
- Respect reduced-motion preferences.
- The reveal must only show the currently authenticated participant's own recipient.
- Do not implement a client-side lookup that accepts an arbitrary participant ID and returns that participant's assignment.
- A participant must not be able to retrieve another person's assignment by changing a URL, ID, request body, or API call.
- Avoid a replay mechanism that could expose data or create inconsistent states. A visual replay, if ever added, must not re-fetch or reveal anyone else's assignment.
2.6 Organiser dashboard
Route: /organizer/[roomId]

The organiser can:
- View room information and participant count.
- View the participant list.
- Copy and share the invitation link.
- Configure fixed assignments and forbidden assignments before finalisation.
- Validate constraints.
- Start/finalise the draw when ready.
- See clear readiness, invalid-constraint, and draw-complete states.
The organiser must not be able to view the complete final assignment mapping after finalisation. This is an explicit prior product preference and should remain in force unless Surya changes it.

Surya must also be registered as a regular participant and receive only Surya's own reveal.

After finalisation:
- Constraints and draw state become immutable.
- Editing controls are disabled in the UI.
- Immutability must also be enforced server-side and at the database layer.
- Do not display the complete assignment mapping to the organiser.
3. Assignment rules and algorithm requirements
This is a constrained one-to-one matching problem.

Let every participant be both a giver and a recipient. A valid assignment is a one-to-one mapping in which every giver has exactly one recipient and every recipient is assigned to exactly one giver.
Hard invariants
1. No participant may be assigned to themselves.
2. Every participant gives to exactly one person.
3. Every participant receives from exactly one person.
4. No recipient may be assigned to multiple givers.
5. Fixed assignments must be honoured exactly.
6. Forbidden assignments must never occur.
7. If the constraints make a valid draw impossible, report that clearly and do not finalise a partial or invalid draw.
8. Once finalised, the draw cannot be regenerated or edited.
9. Use cryptographically secure randomness on the server.
10. Never trust assignments generated by the browser.
Constraint types
- Fixed assignment: A specific giver must receive a specific recipient.
- Forbidden assignment: A specific giver must not receive a specific recipient.
The organiser configures these through the organiser interface. Do not hardcode participant-specific constraints in source code, mock participant components, browser storage, or public API responses.

The currently discussed rules are confidential organiser data. Their actual values must not be copied into frontend code, participant-facing copy, public API responses, browser storage, URLs, or logs. Load organiser-configured rules through protected server-side operations only.
Algorithm concept
1. Build a bipartite graph: givers on one side, recipients on the other.
2. Remove self-assignment edges.
3. Remove forbidden edges.
4. Enforce fixed assignments and reserve their giver and recipient so neither can be used again.
5. Find a complete matching among the remaining participants.
6. Randomise valid choices while preserving the possibility of completing the entire matching.
7. Validate the final mapping before committing it.
Hopcroft–Karp is a possible algorithm for checking whether a bipartite graph has a matching covering all remaining givers. A complete assignment exists when the maximum matching size equals the number of remaining givers.

Randomness nuance: A feasibility-preserving random construction does not necessarily sample uniformly from all valid assignments. Uniform sampling across all valid matchings has not yet been selected as a requirement. Before implementation, clarify whether uniformity is important. At minimum, the result must be randomly generated and satisfy every hard constraint.

Finalisation should occur in a database transaction so a partial draw cannot be committed.
4. Visual identity and design system
The desired look is premium Christmas, not a generic template.
Visual direction
- Deep forest green.
- Warm cream/ivory typography.
- Christmas red accents.
- Restrained gold details.
- Cinematic winter atmosphere.
- Modern editorial design with a subtle luxury feel.
- Elegant, slightly mysterious, warm and inviting.
Avoid:
- Cartoonish Santa-hat decoration.
- Excessive emojis.
- Cheap-looking gradients.
- Overcrowded layouts.
- Generic template aesthetics.
- Animation that interferes with usability or performance.
Palette
Token	Value	Usage
Primary background	#0B1F18	Main page background
Secondary background	#102B21	Alternate sections
Surface	#17382B	Cards and panels
Primary text	#F5EBD7	Main typography
Secondary text	#A9B9A9	Supporting typography
Christmas red	#B83232	Accent and CTA details
Gold	#D6B878	Fine borders and highlights
Use the palette consistently and define reusable design tokens rather than scattering values throughout components.
Typography
Suggested pairing:
- Elegant serif for display headings: Cormorant Garamond or Playfair Display.
- Clean sans-serif for interface text: Inter or Geist.
Use a deliberate typographic hierarchy.
Visual details
Use selectively:
- Lightweight animated snowfall.
- Soft atmospheric lighting.
- Christmas ornaments.
- Elegant gift illustrations.
- Pine branches and winter foliage.
- Fine borders and restrained gold accents.
- Subtle texture.
- Smooth page and component transitions.
Snowfall must be lightweight and must not compromise scrolling, battery, or mobile performance.
5. Frontend implementation requirements
5.1 Preferred stack
- Next.js App Router
- TypeScript with strict typing
- Tailwind CSS
- Framer Motion for animation
- Lucide React for icons
Inspect the existing repository before selecting or changing versions. Preserve the existing package manager and working configuration unless there is a clear reason to change them.
5.2 Frontend architecture
Keep UI components separate from business logic and data access.

Suggested structure (adapt as appropriate):
components/
  layout/
    Navbar.tsx
    Footer.tsx
  christmas/
    Snowfall.tsx
    GiftIllustration.tsx
    GiftReveal.tsx
    ChristmasBackground.tsx
  ui/
    Button.tsx
    Modal.tsx
    Input.tsx
    Toast.tsx
    Card.tsx
  participant/
    ParticipantList.tsx
    ParticipantCard.tsx
    RoomStatus.tsx
  organizer/
    OrganizerOverview.tsx
    ConstraintManager.tsx
    DrawControls.tsx

lib/
  services/
    room-service.ts
    participant-service.ts
    organizer-service.ts
    assignment-service.ts
  mock-data/
    rooms.ts
    participants.ts
  types/
    index.ts
Use sensible route and component organisation. Avoid putting the whole application into one enormous component.
5.3 Mock service layer
Until the backend is implemented, use typed mock services behind stable interfaces for:
- Creating a room.
- Fetching room information.
- Joining a room.
- Fetching participants.
- Managing constraints.
- Validating constraints.
- Starting the draw.
- Fetching the current participant's assignment.
The UI should not depend directly on mock data structures. Replacing mock services with real server/API calls should require minimal UI changes.

Mock data must be clearly identified as mock data. Do not represent a client-side mock as a secure implementation. Never put real confidential constraints, real credentials, or a full real assignment mapping into the frontend.
5.4 Interaction quality
Use Framer Motion thoughtfully for:
- Page transitions.
- Hover and button feedback.
- Modal transitions.
- Gift opening.
- Subtle entrance animations.
Respect prefers-reduced-motion. Avoid adding unnecessary animation libraries.

All visible controls must work. No dead buttons, dead navigation links, or fake interactions that appear functional but do nothing.

Include loading, empty, success, validation, and error states where relevant.
5.5 Responsive design
Mobile-first is mandatory. Support:
- Small Android phones.
- iPhones.
- Tablets.
- Laptops.
- Large desktop screens.
Pay special attention to:
- Gift reveal positioning.
- Navigation.
- Participant lists.
- Organiser dashboard.
- Constraint forms and modals.
No horizontal overflow or broken layouts.
5.6 Accessibility and performance
- Semantic HTML.
- Keyboard-accessible controls.
- Visible focus states.
- Proper form labels and validation messages.
- Appropriate colour contrast.
- Reduced-motion support.
- Avoid unnecessary client components.
- Keep decorative effects lightweight.
- Do not let background animation block pointer or keyboard interaction.
6. Backend and infrastructure architecture
The planned production architecture is:
Layer	Technology	Responsibility
Frontend	Next.js	Pages and user interface
Language	TypeScript	Application logic and types
Styling	Tailwind CSS	UI styling
Backend	Next.js server-side routes/actions	Authoritative business logic
Database	Supabase PostgreSQL	Rooms, participants, constraints, assignments, recovery data
Authentication	`ORGANIZER_PASSPHRASE` + signed HttpOnly cookie (`SESSION_SECRET`) on `/northstar`	Organiser authentication. No Supabase Auth magic links and no SMTP. Participant identity uses a separate HttpOnly participant session cookie only (recovery-code flow removed).
Hosting	Vercel	Website and server runtime
Do not put privileged logic in client components.

Do not create database tables manually in the Supabase Table Editor. Use reviewed, versioned SQL migrations so schema, grants, constraints, and RLS remain reproducible.
7. Security and privacy — non-negotiable
Treat organiser rules and the complete giver-to-recipient mapping as confidential server-side data.

Required controls:
1. All privileged assignment generation and reveal operations happen server-side.
2. Never ship secret rules or the complete mapping to the browser.
3. Participant API responses contain only the minimum data required, especially only that participant's own recipient.
4. Never trust a participant ID supplied by the browser without verifying the associated authenticated session/token.
5. No assignment or secret-constraint table access for anon or ordinary authenticated client roles.
6. Enable and test Row Level Security (RLS) on every exposed table.
7. Apply least-privilege database grants.
8. Keep Supabase secret/service-role credentials server-only. They must never appear in NEXT_PUBLIC_* variables or frontend bundles.
9. Never log secrets, recovery codes, credentials, or full assignment mappings.
10. Avoid exposing source maps or debug endpoints containing sensitive information.
11. Use database transactions for finalisation.
12. Enforce post-finalisation immutability at the database/server layer, not just by disabling UI buttons.
13. Add rate limits and abuse protection to registration, recovery, and reveal endpoints.
14. Test direct API access, IDOR attempts, network responses, browser storage, and database permissions.
15. Do not use CSS hiding, disabled buttons, obscured IDs, or frontend-only checks as security boundaries.
Threat-model limitation
Technical controls can prevent direct disclosure of stored rules and the full mapping, but cannot prevent all inference. Participants may infer some constraints from final outcomes, especially in a small group, or from information other participants voluntarily disclose. Do not promise perfect secrecy.
8. Supabase development project
A development project was created successfully.
Setting	Value
Project name	christmas-friend-2026-dev
Project reference	xtjzdrruiqtedpuisuwn
Region	ap-south-1 (Mumbai)
Database	PostgreSQL 17
Organisation	User's personal organisation
Organisation plan	Free
Last verified status	ACTIVE_HEALTHY
Project URL	https://xtjzdrruiqtedpuisuwn.supabase.co
Dashboard	https://supabase.com/dashboard/project/xtjzdrruiqtedpuisuwn
At the last verification:
- Database was provisioned.
- No tables existed.
- No migrations existed.
- No authentication configuration had been completed.
- No secret key creation/configuration had been completed.
- The Supabase advisor check reported no issues at that point.
- A publishable key and legacy anon key existed, but their values are intentionally not recorded here.
Never ask the user to paste keys into agent chat. Do not place credentials in this document, prompts, source control, or screenshots.
9. Participant recovery proposal — OBSOLETE (removed 16 December 2026)
The recovery-code flow described in this section was removed from the product: there is no recovery UI, no `/api/recovery` route, and participant identity is the HttpOnly `cf_participant` cookie only. This text is kept only as historical context.
A recovery mechanism was proposed because participants are not collecting email addresses.

Proposed flow:
1. When a participant joins, issue a random one-time recovery code and display it once.
2. Store only a keyed hash of the recovery code in the database.
3. On a new device, participant enters the invite link, their name, and recovery code.
4. Server validates and consumes the code, revokes old sessions, issues a new session, and displays a replacement recovery code.
5. Do not collect participant email addresses.
6. If both the session cookie and recovery code are lost, there is no safe automatic recovery without creating an impersonation vulnerability.
Required server-only environment variable:

PARTICIPANT_RECOVERY_HMAC_KEY

Use a different random key in development and production. Generate it locally with a cryptographically secure random generator. Never paste it into chat or source control.

The recovery design must be reviewed for replay protection, rate limiting, code entropy, secure hashing/HMAC, session rotation, and safe cookie handling before implementation.
10. Authentication, environment variables, and secrets
Organiser authentication is **decided**: the discreet, unlinked `/northstar` route asks for `ORGANIZER_PASSPHRASE`; the server verifies it (constant-time comparison) and on success issues a **signed HttpOnly server cookie signed with `SESSION_SECRET`** (HttpOnly, `SameSite=Strict`, `Secure` on HTTPS, short-lived, cleared on logout). No Supabase Auth magic links, no external auth provider, and no SMTP. Every organiser-only endpoint must verify the signed organiser cookie server-side on every privileged operation; hiding `/northstar` is not authentication. Supabase is server-only (`SUPABASE_URL` + `SUPABASE_SECRET_KEY`) from Next.js server code; there is no browser Supabase client and no `NEXT_PUBLIC_SUPABASE_*` variable. Never import the Supabase client into a Client Component and never ship `SUPABASE_SECRET_KEY` to the browser. Participant identity is the HttpOnly participant session cookie (`cf_participant`) only; the one-time recovery-code flow was removed on 16 December 2026.

Still to configure:
- Apply `supabase/migrations/0001_initial_schema.sql` to the development project via reviewed migration tooling.
- Put the real server-only `SUPABASE_SECRET_KEY` value in `.env.local` (never commit or paste into chat).
- Replace the generated default `ORGANIZER_PASSPHRASE` in `.env.local` with a private passphrase only Surya knows.
- Supabase Data API exposure settings (confirm only `public` is exposed and no client role has table access).
- Separate production Supabase project and its own secrets.
- Vercel environment variables with development/preview/production separation.

Expected environment variable inventory (7 variables — do not add public Supabase keys):
Variable	Visibility
NEXT_PUBLIC_SITE_URL	Public (site origin, e.g. `http://localhost:3000`)
SUPABASE_URL	Server-only (Supabase project URL)
SUPABASE_SECRET_KEY	Server-only, highly sensitive (server-only Supabase secret key)
SESSION_SECRET	Server-only, highly sensitive (signs the organiser session cookie; 32+ random bytes)
PARTICIPANT_RECOVERY_HMAC_KEY	Server-only, highly sensitive (HMAC key for recovery codes; 32+ random bytes)
RATE_LIMIT_SALT	Server-only (16+ random bytes; salts IP hashes for rate limiting)
ORGANIZER_PASSPHRASE	Server-only, highly sensitive (unlocks `/northstar`)

No `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, or similar browser Supabase keys may be introduced. Do not put `SUPABASE_DB_URL` or direct DB connection details in browser or normal runtime code; migration tooling only if ever needed.
Use `.env.local` for local secrets and `.env.example` with variable names and safe placeholders only. Never commit `.env.local`. Never print secret values or ask for them in chat.
11. Development and production separation
Use separate Supabase projects:
- Development: christmas-friend-2026-dev — already created.
- Production: christmas-friend-2026-prod — not yet created at last verification.
Rules:
- Local development and Vercel previews use the development project.
- Production deployment uses only production credentials.
- No Supabase Auth redirect URLs or wildcard callbacks are needed (organiser auth is passphrase + signed HttpOnly cookie on `/northstar`; no SMTP).
- Never reuse development secrets in production.
- Verify the target environment before applying migrations or changing infrastructure.
12. Coding-agent workflow
The user intends to use DeepSeek V4.1 Flash as the coding agent and does not want to manually write code. The assistant/user may orchestrate, review, and help with connected tools.

Recommended implementation sequence:
Phase A — Frontend foundation
1. Inspect repository and existing project state.
2. Establish or preserve Next.js + TypeScript + Tailwind setup.
3. Create design tokens, typography, layout, navigation, footer, and shared UI components.
4. Implement landing page.
5. Implement join flow with mock services.
6. Implement participant room/dashboard and participant list.
7. Implement gift reveal experience.
8. Implement organiser dashboard and constraint-management UI.
9. Add responsive behaviour, loading/error/empty states, accessibility, and motion preferences.
10. Run lint, type checks, build, and browser/manual workflow tests.
Phase B — Review frontend
1. Run the application.
2. Inspect all routes at mobile and desktop sizes.
3. Test every visible control and full mock workflow.
4. Fix visual inconsistencies, broken navigation, overflow, and runtime errors.
5. Confirm no confidential real assignment rules or credentials are present in client bundles or mock data.
Phase C — Backend design and security review
Before writing migrations, review:
- Database schema.
- Auth/session model.
- Participant identity and recovery.
- API design.
- Assignment algorithm.
- Threat model.
- RLS policies and grants.
- Transaction/finalisation strategy.
- Security tests.
Do not invent schema and immediately apply it without review.
Phase D — Backend and integration
1. Configure server-only Supabase secrets (`SUPABASE_URL`, `SUPABASE_SECRET_KEY`) and the 7-variable `.env.local`. No Supabase Auth or SMTP setup (organiser auth is `/northstar` + `ORGANIZER_PASSPHRASE` + signed HttpOnly cookie using `SESSION_SECRET`).
2. Create reviewed, versioned SQL migrations (initial schema authored at `supabase/migrations/0001_initial_schema.sql`; not yet applied).
3. Apply migrations to development.
4. Implement server-side room creation and participant registration.
5. Implement organiser-only constraint management.
6. Implement assignment generation and atomic finalisation.
7. Implement private reveal and participant recovery.
8. Replace mock service implementations with real API calls.
9. Test RLS, grants, IDOR, direct API access, immutability, and recovery.
10. Test with fake participants before inviting the real group.
Phase E — Production
1. Create a separate production Supabase project.
2. Configure production secrets and exact Auth redirect URLs.
3. Configure Vercel development/preview/production environments.
4. Configure domain and SMTP.
5. Apply reviewed migrations to production.
6. Run end-to-end and security checks before inviting the real group.
13. Frontend acceptance criteria
The frontend phase is not complete until:
1. Landing page is fully implemented.
2. Invitation/join flow works with mock data.
3. Participant dashboard works.
4. Participant list updates after joining.
5. Gift reveal animation works.
6. Organiser dashboard works.
7. Constraints can be managed through the interface.
8. Draw readiness and invalid-constraint states are represented.
9. Finalised state prevents further editing in the UI.
10. Navigation between all relevant pages works.
11. All pages are responsive.
12. No obvious TypeScript errors.
13. No major runtime errors.
14. Application runs successfully in development mode.
15. Loading, empty, success, and error states are present.
16. Reduced-motion preferences are respected.
17. Mock data is isolated behind service interfaces.
18. No real secrets or confidential assignment values are exposed in frontend code.
Do not claim completion without running the checks and testing the workflows.
14. Decisions not yet finalised
Do not silently invent answers to these:
- Final public-facing website name/domain beyond the working name Christmas Friend 2026.
- Whether participant identity should remain name + recovery code or use another mechanism.
- Whether assignment generation must be uniformly random across all valid matchings, or merely random while satisfying all constraints.
- SMTP provider and sending domain.
- Production hosting/domain details.
- Whether additional exclusions are needed, such as reciprocal pairs or people from the same household drawing each other. None were specified at last update.
Previously agreed preference: the organiser should not be able to view the complete final assignment mapping after finalisation. Preserve this unless Surya explicitly changes it.
15. Known project state — do not assume otherwise
At the time this brief was consolidated:
- The Supabase development project exists.
- No application code had been created in the earlier planning conversation.
- No database tables or migrations had been created.
- Auth, SMTP, RLS policies, and environment variables had not been configured.
- No production Supabase project existed.
- The user has since requested that the frontend be built first using mock data.
Important: Repository and dashboard state may change after this document is written. Always inspect the actual current state before claiming something is missing or complete. This document records the last known state, not a guarantee about the present.
16. Communication preferences and working style
- The user prefers the coding agent to implement directly rather than provide large tutorials or ask the user to write code.
- Give concise, concrete instructions and progress reports.
- Do not overwhelm the user with giant checklists when one immediate next action is sufficient.
- Explain consequential architectural/security choices in plain language.
- Be honest about incomplete work, errors, and assumptions.
- Do not ask the user to share secrets in chat.
- Do not over-personalise unrelated technical responses.
Final standing instruction
Build Christmas Friend 2026 as a real, secure, polished product. Preserve the agreed product behaviour, design direction, privacy boundaries, and architecture across every task. Inspect before changing, implement rather than merely advise, test before claiming success, and never trade security or correctness for a quicker demo.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
