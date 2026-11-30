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

export const repos = pgTable("repos", {
  id: uuid("id").primaryKey().defaultRandom(),
  // Null for the anonymous free scan.
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  defaultBranch: text("default_branch"),
  lastCommitSha: text("last_commit_sha"),
  lastScannedAt: ts("last_scanned_at"),
});

export const scans = pgTable("scans", {
  id: uuid("id").primaryKey().defaultRandom(),
  repoId: uuid("repo_id")
    .notNull()
    .references(() => repos.id, { onDelete: "cascade" }),
  commitSha: text("commit_sha").notNull(),
  reportJson: jsonb("report_json").notNull(),
  score: integer("score").notNull(),
  verdict: verdictEnum("verdict").notNull(),
  confidence: confidenceEnum("confidence").notNull(),
  valueLow: integer("value_low").notNull(),
  valueHigh: integer("value_high").notNull(),
  createdAt: createdAt(),
});

export const findings = pgTable("findings", {
  id: uuid("id").primaryKey().defaultRandom(),
  scanId: uuid("scan_id")
    .notNull()
    .references(() => scans.id, { onDelete: "cascade" }),
  category: findingCategoryEnum("category").notNull(),
  severity: severityEnum("severity").notNull(),
  path: text("path"),
  line: integer("line"),
  rule: text("rule").notNull(),
  fix: text("fix").notNull(),
  effort: effortEnum("effort").notNull(),
});

// One listing = one card on the owner's kanban board.
export const listings = pgTable("listings", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  scanId: uuid("scan_id")
    .notNull()
    .references(() => scans.id, { onDelete: "cascade" }),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  priceLow: integer("price_low").notNull(),
  priceHigh: integer("price_high").notNull(),
  status: pipelineStatusEnum("status").notNull().default("drafted"),
  publishedAt: ts("published_at"),
  createdAt: createdAt(),
});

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
