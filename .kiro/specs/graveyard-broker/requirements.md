# Requirements: Graveyard Broker

Source: Graveyard Broker Product and Technical Spec, 28 Nov 2026. Requirement IDs match the spec's FR numbers. Priority: M = must ship, S = should, C = could (stretch).

## Introduction

An owner pastes a public GitHub repo URL. Graveyard Broker scans it with deterministic rules, produces a verdict (Revive, Sell, Archive), a sale-readiness report and a prioritised fix list, drafts a listing, publishes a public listing page, lets signed-in buyers message the owner, and tracks each listing on a kanban board.

Decisions made on 29 Nov 2026 after the source spec are marked "decided 29 Nov 2026". They override the source spec where the two differ.

## Requirements

### FR-01 Accept and validate a repo URL (M)

**User story:** As an owner, I want to paste a repo URL so that I can start a scan.

1. WHEN the owner submits a URL THEN the system SHALL accept it only if it matches `https://github.com/{owner}/{repo}` (optional trailing `/` or `.git`).
2. IF the URL does not match THEN the system SHALL show a format error and SHALL NOT make any network request.

### FR-02 Fetch tree and file contents (M)

**User story:** As an owner, I want the scan to read my code so that findings come from real file contents.

1. WHEN a scan starts THEN the system SHALL fetch repo metadata (last push, stars, forks, languages, default branch, head commit) and the file tree through the GitHub REST API.
2. The system SHALL skip binary files, vendored folders and files over a size cap, and SHALL cap the total number of files read.
3. IF the cap is reached THEN the system SHALL mark the scan as sampled.
4. The system SHALL list every file from GitHub's tree API, so file counts and committed `.env` detection cover the whole repo even when contents are sampled (updated 1 Dec 2026).
5. The system SHALL read the most useful files first (licenses, READMEs, manifests, env and config files, CI, then code by depth), up to 10,000 files or 48 MB of text, and SHALL stop reading after 35 seconds so the scan completes inside the 60-second route limit.

### FR-03 Progress and recovery (M)

**User story:** As an owner, I want to see progress and clear errors so that I trust the wait.

1. WHILE a scan runs THE system SHALL show the current step (fetching tree, reading files, checking dependencies, writing verdict) and the file count.
2. IF GitHub returns a rate-limit error THEN the system SHALL show when to retry and SHALL NOT deduct a credit.
3. IF the repo is not found or is private THEN the system SHALL say so and SHALL NOT deduct a credit.

### FR-04 Secrets detection (M)

**User story:** As an owner, I want leaked keys found so that I can rotate them before selling.

1. The system SHALL detect likely secrets using pattern rules for known key formats and an entropy check on assignment values.
2. Each secret finding SHALL report path, line and rule name, and SHALL be severity Blocker when the key looks live.
3. The system SHALL redact the value at detection time and SHALL NOT store, log or send it to the model.
4. Each secret finding's fix SHALL tell the owner to rotate the key.

### FR-05 License detection (M)

1. The system SHALL read LICENSE files and manifest license fields.
2. IF no license is found, or licenses are ambiguous, THEN the system SHALL report a finding.
3. IF the repo license conflicts with a dependency license THEN the system SHALL report the conflict.

### FR-06 Dependency health (M)

1. The system SHALL parse supported manifests (package.json, requirements.txt, go.mod, Cargo.toml, composer.json, Gemfile).
2. The system SHALL report packages that are outdated against the latest release, and packages with known vulnerabilities from OSV, each with the manifest path.

### FR-07 Hygiene scoring (S)

1. The system SHALL score README quality, setup instructions, presence of tests and CI, last commit date, and issue and PR activity.

### FR-08 Verdict (M)

**User story:** As an owner, I want a clear verdict so that I can decide quickly.

1. The system SHALL compute the verdict (Revive, Sell, Archive) with rules from readiness score, blocker count, days since last commit, stars and forks, stack popularity band, and whether the project runs.
2. The system SHALL show a one- or two-sentence reason and a confidence level (High, Medium, Low) based on how much of the repo was read and whether it was sampled.
3. The model MAY phrase the reason but SHALL NOT change the verdict.
4. Readiness score weights: security 30, license 20, dependencies 20, docs and setup 15, tests and CI 10, activity 5. Any Blocker SHALL cap the score at 59.

### FR-09 Value range (M)

1. The system SHALL show a value range (low to high) from a lookup table on score band, traction and stack, with the three factors that moved it most.
2. The system SHALL label it "an estimate, not an appraisal" and SHALL NOT show a single number.
3. The range SHALL be capped at $6,000, around the top of typical small-project asking prices, and the cap SHALL be listed in the assumptions.

### FR-10 Fix list (M)

1. The system SHALL list fixes ordered by their effect on sale readiness, each with file and line references and an effort level.

### FR-11 Listing draft (M)

**User story:** As an owner, I want a listing draft so that I can post quickly.

1. The system SHALL generate a title, one-paragraph pitch, "what you get" and stack summary from the redacted report only.
2. Each factual sentence SHALL carry an evidence id present in the report; the server SHALL drop sentences whose id does not match.
3. The draft SHALL mention known blockers and SHALL NOT promise price, traffic, revenue or users.
4. The owner SHALL be able to edit every field.
5. The system SHALL allow one generation plus up to three regenerations per scan.
6. IF the model call fails THEN the system SHALL show the report and offer a template-based listing.

### FR-12 Public listing page (M)

1. WHEN the owner publishes THEN the system SHALL create a public page at a stable slug URL showing summary, condition, stack and the inquiry form.
2. The page SHALL NOT show the owner's email.

### FR-13 Inquiry form (M)

**User story:** As a buyer, I want to contact the owner so that I can start a conversation.

1. Anyone SHALL be able to read a listing page without an account.
2. The buyer SHALL be signed in before sending an inquiry (decided 29 Nov 2026). IF the buyer is signed out THEN the form SHALL send them to sign in and return them to the listing.
3. The form SHALL collect a message and an optional offer range, validated on the server. Name and email come from the buyer's account.
4. The system SHALL use a honeypot field and a per-account and per-IP rate limit.
5. WHEN an inquiry is accepted THEN the system SHALL start a message thread (FR-21), the buyer SHALL see a confirmation, and the thread SHALL appear on the listing's card in the owner's tracker.
6. A buyer SHALL have at most one thread per listing. A second inquiry adds to the existing thread.

### FR-14 Pipeline tracker (M)

The tracker is a kanban board the owner moves by hand. Most of a deal happens outside the app, so the app never guesses a deal's state.

1. The tracker SHALL show one card per listing in five columns: Drafted, Listed, Inquiry, Negotiating, Sold.
2. The owner SHALL move cards between columns by drag and drop and by a status menu on each card (keyboard-usable, FR-20).
3. The system SHALL move a card automatically in two cases only: Drafted to Listed when the listing is published, and Listed to Inquiry when the first thread starts. The owner MAY move it back.
4. Opening a card SHALL show its message threads and the owner's private notes. Off-platform conversations are recorded as notes; they do not get their own card.
5. Tracker data SHALL be visible only to the listing owner.

### FR-15 Credits and the free scan (S)

1. An anonymous visitor SHALL get one free scan, with no account (decided 29 Nov 2026). The system SHALL track it per visitor (cookie) and per IP.
2. After the free scan, every scan SHALL cost one credit, bought through a test-mode checkout at $10 each. Accounts start with 0 credits; signing up does not grant more free scans.
3. Saving a scan to an account, creating a listing, publishing it and using the tracker SHALL require an account. A visitor who signs up after the free scan SHALL be able to keep that scan.
4. Each credit change SHALL be recorded as a credit event.

### FR-16 Ownership notice and unpublish (M)

1. Before publishing, the system SHALL show the ownership notice (right to sell, employer and client ownership warning, license resale limits, not legal or financial advice, platform not a party to the sale) and require the owner to confirm.
2. The owner SHALL be able to unpublish a listing at any time.
3. Each listing page SHALL have a takedown/report link.

### FR-17 Graveyard dashboard (C)

1. The system SHALL show all of the owner's scanned repos as tombstone cards (name, last commit date, verdict badge, readiness score).

### FR-18 License fix PR (C)

1. The system SHALL let the owner open a pull request that adds a license file.
2. The system SHALL NOT request write access to the repo. It links to GitHub's new-file page prefilled with the license text, and the owner creates the branch and pull request on GitHub.

### FR-19 Scan cache (S)

1. WHEN a repo is scanned at a commit that already has a stored scan THEN the system SHALL return the stored report instantly and SHALL NOT deduct a credit.

### FR-20 Accessibility (S)

1. The UI SHALL be fully keyboard-usable with visible focus rings and contrast of at least 4.5:1.
2. Every verdict SHALL show an icon and a word as well as a colour.
3. Reduced-motion mode SHALL remove all animation.
4. Icon-only controls SHALL have text alternatives.

### FR-21 In-app messaging (S)

Added 29 Nov 2026 to keep negotiations in the app. Buyers can still swap contact details and leave; the app makes staying easy but cannot force it.

1. Each thread SHALL belong to one listing and one buyer. Only that buyer and the listing owner SHALL be able to read or post in it.
2. New messages SHALL appear on refresh and by polling every 10 to 15 seconds while a thread is open. Realtime delivery is out of scope.
3. The system SHALL show unread counts to both sides. Email notifications wait for an email provider.
4. Message text SHALL be validated on the server, length-capped, rate-limited and rendered as plain text.
5. Each thread SHALL have a report button that feeds the same takedown process as listings (FR-16).

### FR-22 Accounts (M)

Decided 29 Nov 2026: Better Auth with email and password, plus GitHub and Google sign-in.

1. Users SHALL be able to sign up and sign in with email and password, GitHub or Google.
2. GitHub and Google sign-in SHALL request identity only (name, email). They SHALL NOT request repo access. Spec section 11's "no OAuth" rule is about reading private repos and still holds.
3. Each social provider SHALL be enabled only when its client id and secret are configured.
4. Email verification SHALL be built but disabled by default (`AUTH_REQUIRE_EMAIL_VERIFICATION=false`), and SHALL be switchable on once an email provider exists.
5. Clients SHALL NOT be able to set their own role or credits.
6. Admin rights SHALL be granted only from the command line (`npm run admin:promote`), never from the app.

### FR-23 Admin model settings (S)

Decided 29 Nov 2026: listing text uses the Vercel AI SDK, and a master admin chooses the model.

1. An admin-only area SHALL let the admin add and configure models from OpenAI, Anthropic, Google, DeepSeek, Mistral, xAI (Grok) and Groq.
2. The admin SHALL choose which configured model the listing generator uses.
3. Provider API keys SHALL never be sent to the browser or written to logs.
4. The admin SHALL enter provider API keys in the admin area (decided 29 Nov 2026). Keys SHALL be stored in the database encrypted with AES-256-GCM, using a key held only in an environment variable. After saving, the UI SHALL show only the last 4 characters, and the admin SHALL be able to replace or delete a key but not read it back.
5. The listing generator SHALL call the model only through one interface, so switching models needs no code change.

### FR-24 Email (S)

Added 1 Dec 2026.

1. The system SHALL send email through Resend when `RESEND_API_KEY` and `EMAIL_FROM` are set, and SHALL NOT fail any user action when sending fails.
2. Users SHALL be able to reset a forgotten password by email. The link SHALL expire in one hour, work once, and sign out the user's other sessions. The request SHALL respond the same way whether or not the email has an account.
3. WHEN `AUTH_REQUIRE_EMAIL_VERIFICATION` is true THEN new accounts SHALL confirm their email before signing in, and an unverified sign-in SHALL send a new link.
4. The system SHALL email the listing owner about a new inquiry, and the other side of a thread about a new message, at most once per thread per side every 15 minutes, resetting when that side reads the thread.
5. The system SHALL email admins about new reports.
6. Notification emails SHALL include an unsubscribe link (confirm step for people, RFC 8058 one-click POST for mail clients). Users SHALL be able to switch notifications on and off on their account page. Account emails ignore this setting.
7. Emails SHALL escape all user text and SHALL NOT include the other party's email address.

### FR-25 Public marketplace (S)

Added 2 Dec 2026.

1. `/marketplace` SHALL list every published, not taken-down listing, newest first, 24 per page, with search over titles and stacks, a verdict filter and sorting by readiness score.
2. Anyone SHALL see each listing's title, category, stack, readiness score, last-commit age and blocker count. The verdict is owner-only and SHALL NOT be shown or sent to buyers (changed in v0.10.0).
3. The asking price, repo, seller, summary and the full listing page SHALL be shown only to signed-in users, and SHALL NOT be sent to signed-out browsers in any form (HTML, data payload or page metadata). Price sorting is members-only.
4. Signed-out visitors SHALL see a prompt to create an account or sign in, which returns them to the listing.

Note: repos are public on GitHub, so this gate encourages sign-up rather than keeping the code secret.

### FR-26 Loading states and transitions (S)

1. Every request-time section SHALL show a content-shaped skeleton while loading and animate in when ready.
2. Every form submit SHALL show a pending state and block double submits.
3. Navigation links SHALL show the current page and a pending hint.
4. All of it SHALL respect reduced motion.

### FR-27 Onboarding (S)

Added 4 Dec 2026 (v0.5.0).

1. After sign-up the system SHALL ask "What do you want to do?" (sell, buy, both), then which project categories apply, with search and a selected count. Both steps can be skipped.
2. Sellers SHALL land on the scan page; buyers on the marketplace (filtered when exactly one category was chosen). A safe `next` path SHALL take precedence.

### FR-28 Project categories (S)

1. Each listing SHALL have one category from a fixed list. The scanner SHALL suggest it; the seller SHALL be able to change it. The marketplace SHALL filter by it, and it is public teaser information.

### FR-29 Structured offers (S)

1. Either party in a thread SHALL be able to make an offer with an amount ($1 to $1,000,000, whole dollars), optional terms and an expiry of 3, 7, 14 or 30 days.
2. The other party SHALL accept or decline an open offer; the sender SHALL be able to withdraw it. A new offer from the same person replaces their open one. Expired offers can't be accepted.
3. Accepting SHALL move the listing's card to Negotiating unless it is Sold. No new offers once a card is Sold.
4. Every offer change SHALL appear in the conversation and follow the message email rules. An offer is not a contract, and the app does not handle payment.

### FR-30 Versioned agreements (S)

Added 4 Dec 2026 (v0.6.0).

1. The system SHALL publish Terms of Use, a Seller Agreement, a Buyer Agreement, a Mutual NDA and a Privacy Policy, each with a version derived from its text and an effective date, and every version SHALL stay viewable and downloadable.
2. The system SHALL record each acceptance (user, document, version, time, hashed IP) and list them on Account → Agreements.
3. Terms of Use SHALL be accepted at onboarding; Seller Agreement and Mutual NDA before publishing; Buyer Agreement and Mutual NDA before requesting access. Acceptance SHALL be checked on the server, and a new version SHALL be accepted again.

### FR-31 NDA-gated access (S)

1. Signed-in buyers SHALL request access to a listing's full condition report and messaging, accepting the Buyer Agreement and Mutual NDA.
2. Requests SHALL be approved automatically unless the seller turns that off for the listing; then the seller SHALL approve or decline. Both sides are emailed.
3. Inquiries SHALL require approved access, checked on the server.

### FR-32 Import from GitHub (S)

Added 4 Dec 2026 (v0.7.0).

1. `/import` SHALL list up to 100 public, owned repos for the signed-in user's GitHub account or a given username, using the server's read-only token only.
2. The user SHALL select up to 10 and scan them in sequence through the normal scan endpoint (same credits, cache and rate limits), with per-repo progress; the batch stops when credits run out.

### FR-33 Saved searches (S)

1. Members SHALL save up to 10 marketplace searches (text, category, verdict).
2. WHEN a listing is published for the first time THEN each user with a matching search (other than the seller, with notifications on) SHALL get one email.

### FR-34 Handover checklist (C)

1. Cards in Sold SHALL show an eight-step handover checklist with progress, visible only to the owner.

## Non-functional requirements

- NFR-01: A scan of a repo under 500 files completes in under 60 seconds. Larger repos also complete inside 60 seconds, sampled if needed.
- NFR-02: No secret value is ever stored, logged or sent to the model.
- NFR-03: All AI output cites scan evidence or is omitted.
- NFR-04: Repo URLs are validated before any outbound request (SSRF).
- NFR-05: Repo text sent to the model is delimited as untrusted data, and model output is validated as strict JSON.
- NFR-06: Scans are rate-limited per visitor and per IP.
- NFR-07: Model input and output tokens are capped per scan and per call.
- NFR-08: Owners can delete their data.

## Open questions

- **Production domain.** Depends on the Vercel project name; needed for the production OAuth callback URLs.
- **OSV limits and coverage.** To confirm before relying on it (spec section 7).
- **Spec section 14** was cut off after `tech.md`; any further Kiro plan items (hooks, specs) are not captured here.
