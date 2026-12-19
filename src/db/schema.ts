import {
  pgTable, pgEnum, uuid, text, integer, smallint, timestamp, jsonb, boolean,
  uniqueIndex, index, primaryKey, check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

const ts = (name: string) => timestamp(name, { withTimezone: true });
const created = () => ts("created_at").defaultNow().notNull();

// ── People, identities & settings ───────────────────────────────────
// Sign-in is federated: the company's identity provider vouches for who someone is;
// Wishbone keeps its own person row keyed to that external identity.
// Anyone signed in can file (requester). Admins register products.
// Owner / developer are per-product (below), not global roles.
export const themeModeEnum = pgEnum("theme_mode", ["system", "light", "dark"]);

export const people = pgTable("people", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  avatarKey: text("avatar_key"),
  isAdmin: boolean("is_admin").notNull().default(false), // may also be granted from an IdP group claim
  active: boolean("active").notNull().default(true),     // deprovisioned at the IdP → false
  themeMode: themeModeEnum("theme_mode").notNull().default("system"),
  theme: text("theme").notNull().default("default"), // named palette
  createdAt: created(),
  lastSignInAt: ts("last_sign_in_at"),
});

// One row per external identity. (issuer, subject) is the stable key, never email.
export const authProviders = pgTable("auth_providers", {
  id: text("id").primaryKey(),              // "company-sso"
  protocol: text("protocol").notNull(),     // "oidc" | "saml"
  issuer: text("issuer").notNull().unique(),
  displayName: text("display_name").notNull(), // "Sign in with Company SSO"
  // Claim mapping, e.g. {"email":"email","name":"name","groups":"groups","adminGroup":"wishbone-admins"}
  claimMap: jsonb("claim_map").$type<Record<string, string>>().notNull().default({}),
  enabled: boolean("enabled").notNull().default(true),
  // client id / secret / certs live in env, not here
});

export const identities = pgTable("identities", {
  id: uuid("id").primaryKey().defaultRandom(),
  personId: uuid("person_id").notNull().references(() => people.id, { onDelete: "cascade" }),
  providerId: text("provider_id").notNull().references(() => authProviders.id),
  subject: text("subject").notNull(),       // OIDC sub / SAML NameID
  emailAtSignIn: text("email_at_sign_in"),
  claims: jsonb("claims").notNull().default({}), // last-seen claims, for role mapping and audit
  lastSignInAt: ts("last_sign_in_at"),
  createdAt: created(),
}, (t) => [uniqueIndex("identity_provider_subject").on(t.providerId, t.subject)]);

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),              // random token hash
  personId: uuid("person_id").notNull().references(() => people.id, { onDelete: "cascade" }),
  identityId: uuid("identity_id").references(() => identities.id, { onDelete: "cascade" }),
  expiresAt: ts("expires_at").notNull(),
  createdAt: created(),
});

// ── Products ─────────────────────────────────────────────────────────
export const products = pgTable("products", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(), // "stockroom"
  name: text("name").notNull(),          // "Stockroom"
  ownerId: uuid("owner_id").notNull().references(() => people.id), // makes the final call
  versionCheckUrl: text("version_check_url"), // polled to detect a release going live
  liveVersion: text("live_version"),
  archived: boolean("archived").notNull().default(false),
  createdById: uuid("created_by_id").notNull().references(() => people.id), // an admin
  createdAt: created(),
});

export const productDevelopers = pgTable("product_developers", {
  productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  personId: uuid("person_id").notNull().references(() => people.id),
}, (t) => [primaryKey({ columns: [t.productId, t.personId] })]);

// ── Releases ─────────────────────────────────────────────────────────
// Batches approved requests. Shipped is set only when a release goes live:
// by the version check or by a person marking it live.
export const releaseStatusEnum = pgEnum("release_status", ["planned", "live"]);

export const releases = pgTable("releases", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id").notNull().references(() => products.id),
  version: text("version").notNull(),
  status: releaseStatusEnum("status").notNull().default("planned"),
  liveAt: ts("live_at"),
  liveVia: text("live_via"), // "version_check" | "manual"
  markedLiveById: uuid("marked_live_by_id").references(() => people.id),
  createdAt: created(),
}, (t) => [uniqueIndex("release_version").on(t.productId, t.version)]);

// ── Requests ─────────────────────────────────────────────────────────
// Bar order: submitted → researched → evaluated → approved → in_progress → shipped.
// declined is terminal and turns the bar red at last_active_status.
export const statusEnum = pgEnum("request_status", [
  "submitted", "researched", "evaluated", "approved", "in_progress", "shipped", "declined",
]);

export const requests = pgTable("requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  number: integer("number").generatedAlwaysAsIdentity({ startWith: 100 }).notNull().unique(), // FR-118
  productId: uuid("product_id").notNull().references(() => products.id),
  title: text("title").notNull(),
  body: text("body").notNull(),          // the one freeform request (current revision)
  care: smallint("care").notNull(),      // 1–10 pips: how much the requester cares
  status: statusEnum("status").notNull().default("submitted"),
  lastActiveStatus: statusEnum("last_active_status").notNull().default("submitted"),
  filedById: uuid("filed_by_id").notNull().references(() => people.id),
  filedAt: ts("filed_at").defaultNow().notNull(),
  releaseId: uuid("release_id").references(() => releases.id),
  declineReason: text("decline_reason"), // sent to the requester automatically
  declinedAt: ts("declined_at"),
  reconsiderAskedAt: ts("reconsider_asked_at"), // one ask per request
  reconsiderNote: text("reconsider_note"),
  mergedIntoId: uuid("merged_into_id"), // duplicate merging (open)
  nextResearchAt: ts("next_research_at"), // AI sweep picks up due rows every few minutes
  updatedAt: ts("updated_at").defaultNow().notNull(),
}, (t) => [
  index("requests_product_status").on(t.productId, t.status),
  index("requests_filed_by").on(t.filedById),
  check("care_range", sql`${t.care} between 1 and 10`),
]);

export const requestRevisions = pgTable("request_revisions", {
  id: uuid("id").primaryKey().defaultRandom(),
  requestId: uuid("request_id").notNull().references(() => requests.id, { onDelete: "cascade" }),
  version: integer("version").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  authorId: uuid("author_id").notNull().references(() => people.id),
  createdAt: created(),
}, (t) => [uniqueIndex("revision_version").on(t.requestId, t.version)]);

export const attachments = pgTable("attachments", {
  id: uuid("id").primaryKey().defaultRandom(),
  requestId: uuid("request_id").notNull().references(() => requests.id, { onDelete: "cascade" }),
  storageKey: text("storage_key").notNull(),
  filename: text("filename").notNull(),
  contentType: text("content_type").notNull(),
  bytes: integer("bytes").notNull(),
  uploadedById: uuid("uploaded_by_id").notNull().references(() => people.id),
  createdAt: created(),
});

// Threaded comments in the right rail, optionally anchored to a span of the request text.
export const comments = pgTable("comments", {
  id: uuid("id").primaryKey().defaultRandom(),
  requestId: uuid("request_id").notNull().references(() => requests.id, { onDelete: "cascade" }),
  parentId: uuid("parent_id"),            // null = thread root
  authorId: uuid("author_id").notNull().references(() => people.id),
  body: text("body").notNull(),
  anchorRevisionId: uuid("anchor_revision_id").references(() => requestRevisions.id),
  anchorStart: integer("anchor_start"),   // char offsets into that revision's body
  anchorEnd: integer("anchor_end"),
  anchorQuote: text("anchor_quote"),      // re-anchor by text after edits
  resolvedAt: ts("resolved_at"),
  createdAt: created(),
}, (t) => [index("comments_request").on(t.requestId)]);

// ── AI work ──────────────────────────────────────────────────────────
// research + evaluate run on a sweep every few minutes; implementation_prompt runs on Proceed.
// AI never answers the requester and never approves.
export const aiTaskEnum = pgEnum("ai_task", ["research", "evaluate", "implementation_prompt"]);
export const runStatusEnum = pgEnum("run_status", ["queued", "running", "done", "failed"]);

export const aiRuns = pgTable("ai_runs", {
  id: uuid("id").primaryKey().defaultRandom(),
  requestId: uuid("request_id").notNull().references(() => requests.id, { onDelete: "cascade" }),
  task: aiTaskEnum("task").notNull(),
  status: runStatusEnum("status").notNull().default("queued"),
  model: text("model"),
  input: jsonb("input").notNull().default({}),
  output: jsonb("output"),
  error: text("error"),
  inputTokens: integer("input_tokens"),
  outputTokens: integer("output_tokens"),
  createdAt: created(),
  finishedAt: ts("finished_at"),
});

// The Recommendation card: verdict first, summary, Fit/Value/Risk out of 5. No effort score.
export const verdictEnum = pgEnum("verdict", ["approve", "decline", "already_exists", "needs_info"]);

export const recommendations = pgTable("recommendations", {
  id: uuid("id").primaryKey().defaultRandom(),
  requestId: uuid("request_id").notNull().references(() => requests.id, { onDelete: "cascade" }),
  aiRunId: uuid("ai_run_id").notNull().references(() => aiRuns.id),
  revisionId: uuid("revision_id").references(() => requestRevisions.id), // what it evaluated
  verdict: verdictEnum("verdict").notNull(),
  summary: text("summary").notNull(),
  fit: smallint("fit").notNull(),
  value: smallint("value").notNull(),
  risk: smallint("risk").notNull(),
  rationale: jsonb("rationale").$type<{ fit: string; value: string; risk: string }>().notNull(),
  existingRef: text("existing_ref"),     // for already_exists: where it lives today
  duplicateOfId: uuid("duplicate_of_id"),// for already_exists: another request
  precedentIds: jsonb("precedent_ids").$type<string[]>().notNull().default([]), // owner_decisions cited
  superseded: boolean("superseded").notNull().default(false),
  createdAt: created(),
}, (t) => [check("scores_range", sql`${t.fit} between 1 and 5 and ${t.value} between 1 and 5 and ${t.risk} between 1 and 5`)]);

// ── Owner decisions = the answer log (precedent for future evaluations) ─
// proceed → approved (+ implementation prompt); return → back for more info/research; reject → declined.
export const ownerActionEnum = pgEnum("owner_action", ["proceed", "return", "reject", "reconsider_granted", "reconsider_denied"]);

export const ownerDecisions = pgTable("owner_decisions", {
  id: uuid("id").primaryKey().defaultRandom(),
  requestId: uuid("request_id").notNull().references(() => requests.id, { onDelete: "cascade" }),
  productId: uuid("product_id").notNull().references(() => products.id),
  recommendationId: uuid("recommendation_id").references(() => recommendations.id),
  action: ownerActionEnum("action").notNull(),
  reason: text("reason"),                 // shown to requester on reject
  principle: text("principle"),           // optional one-line rule to reuse as precedent
  decidedById: uuid("decided_by_id").notNull().references(() => people.id),
  createdAt: created(),
}, (t) => [index("owner_decisions_product").on(t.productId, t.createdAt)]);

// Proceed: Claude drafts the prompt a developer hands to a coding agent, plus decision cards.
export const promptStatusEnum = pgEnum("prompt_status", ["draft", "approved", "superseded"]);

export const implementationPrompts = pgTable("implementation_prompts", {
  id: uuid("id").primaryKey().defaultRandom(),
  requestId: uuid("request_id").notNull().references(() => requests.id, { onDelete: "cascade" }),
  aiRunId: uuid("ai_run_id").references(() => aiRuns.id),
  version: integer("version").notNull(),
  body: text("body").notNull(),
  status: promptStatusEnum("status").notNull().default("draft"),
  editedById: uuid("edited_by_id").references(() => people.id),
  approvedById: uuid("approved_by_id").references(() => people.id), // open: is this step needed?
  approvedAt: ts("approved_at"),
  createdAt: created(),
});

// A choice the implementation needs from the owner; options suggested by Claude.
export const decisionCards = pgTable("decision_cards", {
  id: uuid("id").primaryKey().defaultRandom(),
  requestId: uuid("request_id").notNull().references(() => requests.id, { onDelete: "cascade" }),
  promptId: uuid("prompt_id").references(() => implementationPrompts.id),
  question: text("question").notNull(),
  options: jsonb("options").$type<{ label: string; detail?: string; recommended?: boolean }[]>().notNull(),
  chosen: text("chosen"),
  note: text("note"),
  answeredById: uuid("answered_by_id").references(() => people.id),
  answeredAt: ts("answered_at"),
  createdAt: created(),
});

// ── Log & notifications ─────────────────────────────────────────────
// Collapsed log on the request page; also the feed for future integrations.
export const events = pgTable("events", {
  id: uuid("id").primaryKey().defaultRandom(),
  requestId: uuid("request_id").notNull().references(() => requests.id, { onDelete: "cascade" }),
  actorId: uuid("actor_id").references(() => people.id), // null = system/AI
  type: text("type").notNull(), // "status.changed", "revision.created", "recommendation.created", ...
  data: jsonb("data").notNull().default({}),
  createdAt: created(),
}, (t) => [index("events_request").on(t.requestId, t.createdAt)]);

export const notifications = pgTable("notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  personId: uuid("person_id").notNull().references(() => people.id),
  requestId: uuid("request_id").references(() => requests.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(), // "declined", "needs_info", "shipped", "status_changed"
  data: jsonb("data").notNull().default({}),
  emailedAt: ts("emailed_at"),
  readAt: ts("read_at"),
  createdAt: created(),
}, (t) => [index("notifications_person").on(t.personId, t.readAt)]);

// ── Integrations (later) ────────────────────────────────────────────
// Outbox for things that need a person's decision; first consumer: the ops app's inbox.
export const integrationOutbox = pgTable("integration_outbox", {
  id: uuid("id").primaryKey().defaultRandom(),
  target: text("target").notNull(),     // "ops-app"
  personId: uuid("person_id").notNull().references(() => people.id),
  requestId: uuid("request_id").references(() => requests.id, { onDelete: "cascade" }),
  subject: text("subject").notNull(),   // "FR-118 awaits your decision"
  externalRef: text("external_ref"),
  state: text("state").notNull().default("pending"), // pending | delivered | withdrawn | failed
  lastError: text("last_error"),
  createdAt: created(),
});
