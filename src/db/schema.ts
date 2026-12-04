// Data model from spec section 10, updated with decisions from 29 Nov 2026:
// Better Auth accounts, a per-listing kanban tracker, and in-app message threads.
// Findings store path, line and rule only. There is deliberately no column
// that could hold a detected secret value (spec section 7 and 11).
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const verdictEnum = pgEnum("verdict", ["revive", "sell", "archive"]);
export const confidenceEnum = pgEnum("confidence", ["high", "medium", "low"]);
export const severityEnum = pgEnum("severity", ["blocker", "high", "medium", "low"]);
export const findingCategoryEnum = pgEnum("finding_category", [
  "secrets",
  "license",
  "dependencies",
  "docs",
  "tests",
  "activity",
  "structure",
]);
export const effortEnum = pgEnum("effort", ["small", "medium", "large"]);
// FR-14 kanban columns. The status lives on the listing only: one card per listing.
export const pipelineStatusEnum = pgEnum("pipeline_status", [
  "drafted",
  "listed",
  "inquiry",
  "negotiating",
  "sold",
]);
export const userRoleEnum = pgEnum("user_role", ["user", "admin"]);
// Onboarding answer to "What do you want to do?" (v0.5.0).
export const userIntentEnum = pgEnum("user_intent", ["sell", "buy", "both"]);
export const offerStatusEnum = pgEnum("offer_status", ["pending", "accepted", "declined", "withdrawn"]);
export const messageKindEnum = pgEnum("message_kind", ["text", "event"]);
export const accessStatusEnum = pgEnum("access_status", ["pending", "approved", "declined"]);
export const reportTargetEnum = pgEnum("report_target", ["listing", "thread"]);
export const reportStatusEnum = pgEnum("report_status", ["open", "resolved"]);
export const aiProviderEnum = pgEnum("ai_provider", [
  "openai",
  "anthropic",
  "google",
  "deepseek",
  "mistral",
  "xai",
  "groq",
]);

const ts = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => ts("created_at").notNull().defaultNow();
const updatedAt = () =>
  ts("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

// ---------------------------------------------------------------------------
// Auth tables (Better Auth core schema, plural names, uuid ids).
// Field keys must match Better Auth's model fields; column names are snake_case.
// ---------------------------------------------------------------------------

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  // App fields (Better Auth additionalFields, not settable by the client).
  // The one free scan is for anonymous visitors, so accounts start at 0 credits.
  credits: integer("credits").notNull().default(0),
  role: userRoleEnum("role").notNull().default("user"),
  // Email for new inquiries, messages and (admins) reports. Account emails ignore it.
  emailNotifications: boolean("email_notifications").notNull().default(true),
  // Onboarding (v0.5.0). Null intent = not onboarded yet.
  intent: userIntentEnum("intent"),
  // Project categories the user sells or wants to buy (ids from lib/categories.ts).
  interests: text("interests").array().notNull().default([]),
  onboardedAt: ts("onboarded_at"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    expiresAt: ts("expires_at").notNull(),
    token: text("token").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("sessions_user_id_idx").on(t.userId)],
);

export const accounts = pgTable(
  "accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: ts("access_token_expires_at"),
    refreshTokenExpiresAt: ts("refresh_token_expires_at"),
    scope: text("scope"),
    // Hashed by Better Auth (scrypt). Never a plain password.
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("accounts_user_id_idx").on(t.userId)],
);

export const verifications = pgTable(
  "verifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: ts("expires_at").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("verifications_identifier_idx").on(t.identifier)],
);

// ---------------------------------------------------------------------------
// App tables
// ---------------------------------------------------------------------------

// One row per public GitHub repo, shared by everyone who scans it.
export const repos = pgTable("repos", {
  id: uuid("id").primaryKey().defaultRandom(),
  // Canonical lowercase "owner/name".
  fullName: text("full_name").notNull().unique(),
  url: text("url").notNull(),
  // GitHub's numeric id for the repo owner, used for the basic ownership check.
  githubOwnerId: text("github_owner_id"),
  defaultBranch: text("default_branch"),
  lastCommitSha: text("last_commit_sha"),
  lastScannedAt: ts("last_scanned_at"),
});

// One row per scan request. A cache hit (FR-19) copies the stored report into a
// new row for the new viewer, so access control stays per row.
export const scans = pgTable(
  "scans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    repoId: uuid("repo_id")
      .notNull()
      .references(() => repos.id, { onDelete: "cascade" }),
    // Owner of this scan: a signed-in user, or an anonymous visitor cookie id.
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    visitorId: text("visitor_id"),
    commitSha: text("commit_sha").notNull(),
    reportJson: jsonb("report_json").notNull(),
    score: integer("score").notNull(),
    verdict: verdictEnum("verdict").notNull(),
    confidence: confidenceEnum("confidence").notNull(),
    valueLow: integer("value_low").notNull(),
    valueHigh: integer("value_high").notNull(),
    fromCache: boolean("from_cache").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    index("scans_repo_commit_idx").on(t.repoId, t.commitSha),
    index("scans_user_idx").on(t.userId),
    index("scans_visitor_idx").on(t.visitorId),
  ],
);

export const findings = pgTable(
  "findings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    scanId: uuid("scan_id")
      .notNull()
      .references(() => scans.id, { onDelete: "cascade" }),
    // The finding's id inside report_json (also its evidence id for the model).
    findingKey: text("finding_key").notNull(),
    category: findingCategoryEnum("category").notNull(),
    severity: severityEnum("severity").notNull(),
    title: text("title").notNull(),
    path: text("path"),
    line: integer("line"),
    rule: text("rule").notNull(),
    fix: text("fix").notNull(),
    effort: effortEnum("effort").notNull(),
    // Owner ticks a fix off in the report (signature "rise" moment).
    resolvedAt: ts("resolved_at"),
  },
  (t) => [index("findings_scan_idx").on(t.scanId)],
);

// One anonymous free scan per visitor cookie, per IP and per account (FR-15).
export const freeScans = pgTable(
  "free_scans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    visitorId: text("visitor_id").notNull(),
    // HMAC of the IP address, never the raw IP.
    ipHash: text("ip_hash").notNull(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [
    index("free_scans_visitor_idx").on(t.visitorId),
    index("free_scans_ip_idx").on(t.ipHash),
    index("free_scans_user_idx").on(t.userId),
  ],
);

// One listing = one card on the owner's kanban board (FR-14).
export const listings = pgTable(
  "listings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    scanId: uuid("scan_id")
      .notNull()
      .references(() => scans.id, { onDelete: "cascade" }),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    included: text("included").notNull(),
    stack: text("stack").notNull(),
    blockersNote: text("blockers_note").notNull(),
    // Project category (lib/categories.ts). Suggested by the scanner, confirmed by the seller.
    category: text("category").notNull().default("other"),
    priceLow: integer("price_low").notNull(),
    priceHigh: integer("price_high").notNull(),
    status: pipelineStatusEnum("status").notNull().default("drafted"),
    // Approve buyers' access requests (NDA accepted) without asking the seller (v0.6.0).
    autoApprove: boolean("auto_approve").notNull().default(true),
    // Saved-search alerts are sent once per listing (v0.7.0).
    alertsSentAt: ts("alerts_sent_at"),
    // Handover checklist items done after a sale (v0.7.0, ids in lib/handover.ts).
    handover: text("handover").array().notNull().default([]),
    // 1 generation + up to 3 regenerations (FR-11).
    generations: integer("generations").notNull().default(0),
    draftSource: text("draft_source").notNull().default("template"),
    // AI plain-language explanation per finding id, and the verdict reason text.
    explanations: jsonb("explanations").$type<Record<string, string>>().notNull().default({}),
    verdictReason: text("verdict_reason"),
    ownershipConfirmedAt: ts("ownership_confirmed_at"),
    publishedAt: ts("published_at"),
    // Set when an admin takes the listing down after a report.
    takenDownAt: ts("taken_down_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("listings_owner_idx").on(t.ownerId)],
);

// Owner's private notes on a card (also covers deals that happen off-platform).
export const listingNotes = pgTable("listing_notes", {
  id: uuid("id").primaryKey().defaultRandom(),
  listingId: uuid("listing_id")
    .notNull()
    .references(() => listings.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  createdAt: createdAt(),
});

// One thread per signed-in buyer per listing. Started by the inquiry form.
export const threads = pgTable(
  "threads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listingId: uuid("listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    buyerId: uuid("buyer_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    offer: text("offer"),
    createdAt: createdAt(),
    lastMessageAt: ts("last_message_at").notNull().defaultNow(),
    // Last notification email per side. Throttles emails to one per 15 minutes;
    // reset when that side reads the thread.
    ownerNotifiedAt: ts("owner_notified_at"),
    buyerNotifiedAt: ts("buyer_notified_at"),
  },
  (t) => [uniqueIndex("threads_listing_buyer_uq").on(t.listingId, t.buyerId)],
);

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    threadId: uuid("thread_id")
      .notNull()
      .references(() => threads.id, { onDelete: "cascade" }),
    senderId: uuid("sender_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    // "event" = generated by the app (offers), shown differently from chat.
    kind: messageKindEnum("kind").notNull().default("text"),
    readAt: ts("read_at"),
    createdAt: createdAt(),
  },
  (t) => [index("messages_thread_created_idx").on(t.threadId, t.createdAt)],
);

export const creditEvents = pgTable("credit_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  delta: integer("delta").notNull(),
  reason: text("reason").notNull(),
  createdAt: createdAt(),
});

// Takedown and abuse reports for listings and threads (FR-16, FR-21).
export const reports = pgTable("reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  targetType: reportTargetEnum("target_type").notNull(),
  targetId: uuid("target_id").notNull(),
  reporterId: uuid("reporter_id").references(() => users.id, { onDelete: "set null" }),
  reporterEmail: text("reporter_email"),
  reason: text("reason").notNull(),
  details: text("details").notNull(),
  status: reportStatusEnum("status").notNull().default("open"),
  createdAt: createdAt(),
});

// Fixed-window rate limit counters (NFR-06). Works across serverless instances.
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  windowStart: ts("window_start").notNull(),
  count: integer("count").notNull(),
});

// Admin-entered AI provider keys (FR-23). Encrypted with AES-256-GCM; the
// encryption key lives only in SETTINGS_ENCRYPTION_KEY.
export const aiProviderKeys = pgTable("ai_provider_keys", {
  provider: aiProviderEnum("provider").primaryKey(),
  encryptedKey: text("encrypted_key").notNull(),
  last4: text("last4").notNull(),
  updatedAt: updatedAt(),
});

// Small key/value store for admin settings, e.g. the active listing model.
export const appSettings = pgTable("app_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: updatedAt(),
});

// Structured offers inside a thread (v0.5.0). Either side can offer; the
// other side accepts or declines; the sender can withdraw.
export const offers = pgTable(
  "offers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    threadId: uuid("thread_id")
      .notNull()
      .references(() => threads.id, { onDelete: "cascade" }),
    fromId: uuid("from_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    amount: integer("amount").notNull(),
    terms: text("terms").notNull().default(""),
    status: offerStatusEnum("status").notNull().default("pending"),
    expiresAt: ts("expires_at").notNull(),
    respondedAt: ts("responded_at"),
    createdAt: createdAt(),
  },
  (t) => [index("offers_thread_idx").on(t.threadId, t.createdAt)],
);

// Versioned agreement acceptances (v0.6.0). Version = hash of the text.
export const agreementAcceptances = pgTable(
  "agreement_acceptances",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    doc: text("doc").notNull(),
    version: text("version").notNull(),
    // HMAC of the IP at acceptance time, never the raw IP.
    ipHash: text("ip_hash"),
    acceptedAt: ts("accepted_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("agreement_acceptances_uq").on(t.userId, t.doc, t.version)],
);

// NDA-gated access to a listing's full details (v0.6.0, adopted from Acquire.com).
export const accessRequests = pgTable(
  "access_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listingId: uuid("listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    buyerId: uuid("buyer_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: accessStatusEnum("status").notNull().default("pending"),
    note: text("note").notNull().default(""),
    ndaVersion: text("nda_version").notNull(),
    createdAt: createdAt(),
    decidedAt: ts("decided_at"),
  },
  (t) => [uniqueIndex("access_requests_listing_buyer_uq").on(t.listingId, t.buyerId)],
);

// Buyers' saved marketplace searches with email alerts (v0.7.0).
export const savedSearches = pgTable(
  "saved_searches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    q: text("q").notNull().default(""),
    category: text("category"),
    verdict: verdictEnum("verdict"),
    createdAt: createdAt(),
  },
  (t) => [index("saved_searches_user_idx").on(t.userId)],
);
