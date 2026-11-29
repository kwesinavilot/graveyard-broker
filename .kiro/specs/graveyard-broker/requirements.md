# Requirements: Graveyard Broker

Source: Graveyard Broker Product and Technical Spec, 28 Nov 2026. Requirement IDs match the spec's FR numbers. Priority: M = must ship, S = should, C = could (stretch).

## Introduction

An owner pastes a public GitHub repo URL. Graveyard Broker scans it with deterministic rules, produces a verdict (Revive, Sell, Archive), a sale-readiness report and a prioritised fix list, drafts a listing, publishes a public listing page with an inquiry form, and tracks inquiries through a pipeline.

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

1. The form SHALL collect name, email, message and an optional offer range, validated on the server.
2. The system SHALL use a honeypot field and a per-IP rate limit.
3. WHEN an inquiry is accepted THEN the buyer SHALL see a confirmation and the inquiry SHALL appear in the owner's tracker.

### FR-14 Pipeline tracker (M)

1. The tracker SHALL show a board with statuses Drafted, Listed, Inquiry, Negotiating, Sold.
2. The owner SHALL be able to move items between statuses and add notes.
3. Inquiry data SHALL be visible only to the listing owner.

### FR-15 Credits (S)

1. Each account SHALL start with 2 free analyses.
2. WHEN credits reach zero THEN the system SHALL offer a test-mode checkout at $10 per analysis.
3. Each credit change SHALL be recorded as a credit event.

### FR-16 Ownership notice and unpublish (M)

1. Before publishing, the system SHALL show the ownership notice (right to sell, employer and client ownership warning, license resale limits, not legal or financial advice, platform not a party to the sale) and require the owner to confirm.
2. The owner SHALL be able to unpublish a listing at any time.
3. Each listing page SHALL have a takedown/report link.

### FR-17 Graveyard dashboard (C)

1. The system SHALL show all of the owner's scanned repos as tombstone cards (name, last commit date, verdict badge, readiness score).

### FR-18 License fix PR (C)

1. The system SHALL be able to open a pull request that adds a license file.

### FR-19 Scan cache (S)

1. WHEN a repo is scanned at a commit that already has a stored scan THEN the system SHALL return the stored report instantly and SHALL NOT deduct a credit.

### FR-20 Accessibility (S)

1. The UI SHALL be fully keyboard-usable with visible focus rings and contrast of at least 4.5:1.
2. Every verdict SHALL show an icon and a word as well as a colour.
3. Reduced-motion mode SHALL remove all animation.
4. Icon-only controls SHALL have text alternatives.

## Non-functional requirements

- NFR-01: A scan of a repo under 500 files completes in under 60 seconds.
- NFR-02: No secret value is ever stored, logged or sent to the model.
- NFR-03: All AI output cites scan evidence or is omitted.
- NFR-04: Repo URLs are validated before any outbound request (SSRF).
- NFR-05: Repo text sent to the model is delimited as untrusted data, and model output is validated as strict JSON.
- NFR-06: Scans are rate-limited per visitor and per IP.
- NFR-07: Model input and output tokens are capped per scan and per call.
- NFR-08: Owners can delete their data.

## Open questions

- **Identity without OAuth.** FR-15 needs accounts (2 free credits each) and FR-14 needs owner-only access, but section 11 rules out OAuth. How does an owner sign in (email magic link, anonymous session, other)?
- **Pipeline statuses.** Drafted and Listed describe a listing; Inquiry, Negotiating and Sold describe a conversation. Is the tracker board one card per listing or one per inquiry? The schema currently allows the status on both.
- **LLM provider.** Not chosen.
- **Hosting.** Not chosen. Affects Postgres provider and connection pooling.
- **OSV limits and coverage.** To confirm before relying on it (spec section 7).
- **Spec section 14** was cut off after `tech.md`; any further Kiro plan items (hooks, specs) are not captured here.
