// Data model from spec section 10.
// Findings store path, line and rule only. There is deliberately no column
// that could hold a detected secret value (spec section 7 and 11).
import {
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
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
// FR-14 pipeline statuses.
export const pipelineStatusEnum = pgEnum("pipeline_status", [
  "drafted",
  "listed",
  "inquiry",
  "negotiating",
  "sold",
]);

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  credits: integer("credits").notNull().default(2),
  createdAt: createdAt(),
});

export const repos = pgTable("repos", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  defaultBranch: text("default_branch"),
  lastCommitSha: text("last_commit_sha"),
  lastScannedAt: timestamp("last_scanned_at", { withTimezone: true }),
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

export const listings = pgTable("listings", {
  id: uuid("id").primaryKey().defaultRandom(),
  scanId: uuid("scan_id")
    .notNull()
    .references(() => scans.id, { onDelete: "cascade" }),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  priceLow: integer("price_low").notNull(),
  priceHigh: integer("price_high").notNull(),
  status: pipelineStatusEnum("status").notNull().default("drafted"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
});

export const inquiries = pgTable("inquiries", {
  id: uuid("id").primaryKey().defaultRandom(),
  listingId: uuid("listing_id")
    .notNull()
    .references(() => listings.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  email: text("email").notNull(),
  message: text("message").notNull(),
  offer: text("offer"),
  status: pipelineStatusEnum("status").notNull().default("inquiry"),
  createdAt: createdAt(),
});

export const inquiryNotes = pgTable("inquiry_notes", {
  id: uuid("id").primaryKey().defaultRandom(),
  inquiryId: uuid("inquiry_id")
    .notNull()
    .references(() => inquiries.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  createdAt: createdAt(),
});

export const creditEvents = pgTable("credit_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  delta: integer("delta").notNull(),
  reason: text("reason").notNull(),
  createdAt: createdAt(),
});
