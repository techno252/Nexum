import { sql } from "drizzle-orm";
import {
  boolean, date, index, integer, jsonb, pgTable, primaryKey, real, text, timestamp, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";
import type { SubscriptionStatus, Title } from "@/lib/types";

const at = (name: string) => timestamp(name, { withTimezone: true });
const now = (name: string) => at(name).notNull().defaultNow();

/* ---------- Accounts (shape required by better-auth) ---------- */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: now("created_at"),
  updatedAt: now("updated_at"),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: at("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: now("created_at"),
  updatedAt: now("updated_at"),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
}, (t) => [index("session_user_idx").on(t.userId)]);

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: at("access_token_expires_at"),
  refreshTokenExpiresAt: at("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: now("created_at"),
  updatedAt: now("updated_at"),
}, (t) => [index("account_user_idx").on(t.userId)]);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: at("expires_at").notNull(),
  createdAt: now("created_at"),
  updatedAt: now("updated_at"),
}, (t) => [index("verification_identifier_idx").on(t.identifier)]);

/* ---------- Profiles ---------- */

export const profiles = pgTable("profiles", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  color: text("color").notNull(),
  isKids: boolean("is_kids").notNull().default(false),
  maxMaturity: integer("max_maturity").notNull().default(4),
  pinHash: text("pin_hash"),
  pinFailures: integer("pin_failures").notNull().default(0),
  pinLockedUntil: at("pin_locked_until"),
  region: text("region").notNull().default("US"),
  language: text("language").notNull().default("en"),
  favoriteGenres: text("favorite_genres").array().notNull().default(sql`'{}'::text[]`),
  onlyMyServices: boolean("only_my_services").notNull().default(false),
  onboarded: boolean("onboarded").notNull().default(false),
  createdAt: now("created_at"),
}, (t) => [index("profiles_user_idx").on(t.userId)]);

/** Which profile a signed-in device is using. Kept server-side so a client cannot skip a PIN. */
export const activeProfiles = pgTable("active_profiles", {
  sessionId: text("session_id").primaryKey().references(() => session.id, { onDelete: "cascade" }),
  profileId: uuid("profile_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
});

const profileRef = () =>
  uuid("profile_id").notNull().references(() => profiles.id, { onDelete: "cascade" });

/* ---------- Subscriptions (shared by the household) ---------- */

export const subscriptions = pgTable("subscriptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  providerId: text("provider_id").notNull(),
  plan: text("plan"),
  priceCents: integer("price_cents"),
  currency: text("currency").notNull().default("USD"),
  cycle: text("cycle").$type<"monthly" | "yearly">().notNull().default("monthly"),
  renewsOn: date("renews_on"),
  endsOn: date("ends_on"),
  status: text("status").$type<Exclude<SubscriptionStatus, "expired">>().notNull().default("active"),
  createdAt: now("created_at"),
}, (t) => [uniqueIndex("subscriptions_user_provider_idx").on(t.userId, t.providerId)]);

/* ---------- Catalogue ---------- */

/** Normalised movies and shows: a cache for live sources, and the anchor for viewer data. */
export const titles = pgTable("titles", {
  id: text("id").primaryKey(),
  source: text("source").notNull(),
  kind: text("kind").notNull(),
  name: text("name").notNull(),
  year: integer("year"),
  rating: real("rating"),
  data: jsonb("data").$type<Omit<Title, "offers">>().notNull(),
  refreshedAt: now("refreshed_at"),
});

export const episodes = pgTable("episodes", {
  titleId: text("title_id").notNull().references(() => titles.id, { onDelete: "cascade" }),
  season: integer("season").notNull(),
  number: integer("number").notNull(),
  name: text("name").notNull(),
  synopsis: text("synopsis").notNull(),
  airDate: date("air_date"),
  runtime: integer("runtime"),
  refreshedAt: now("refreshed_at"),
}, (t) => [primaryKey({ columns: [t.titleId, t.season, t.number] })]);

/** Records that a title's offers were checked in a region, even when there were none. */
export const availabilityChecks = pgTable("availability_checks", {
  titleId: text("title_id").notNull().references(() => titles.id, { onDelete: "cascade" }),
  region: text("region").notNull(),
  checkedAt: now("checked_at"),
}, (t) => [primaryKey({ columns: [t.titleId, t.region] })]);

export const availability = pgTable("availability", {
  titleId: text("title_id").notNull().references(() => titles.id, { onDelete: "cascade" }),
  region: text("region").notNull(),
  providerId: text("provider_id").notNull(),
  type: text("type").notNull(),
  price: real("price"),
  currency: text("currency"),
  url: text("url"),
  addedOn: date("added_on"),
  leavesOn: date("leaves_on"),
}, (t) => [primaryKey({ columns: [t.titleId, t.region, t.providerId, t.type] })]);

/* ---------- Viewer data ---------- */

export const lists = pgTable("lists", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  /** The one built-in list behind every "add to watchlist" button. */
  isWatchlist: boolean("is_watchlist").notNull().default(false),
  shareCode: text("share_code").unique(),
  createdAt: now("created_at"),
}, (t) => [
  index("lists_owner_idx").on(t.ownerId),
  uniqueIndex("lists_one_watchlist_idx").on(t.ownerId).where(sql`${t.isWatchlist}`),
]);

export const listMembers = pgTable("list_members", {
  listId: uuid("list_id").notNull().references(() => lists.id, { onDelete: "cascade" }),
  profileId: profileRef(),
  joinedAt: now("joined_at"),
}, (t) => [primaryKey({ columns: [t.listId, t.profileId] })]);

export const listItems = pgTable("list_items", {
  listId: uuid("list_id").notNull().references(() => lists.id, { onDelete: "cascade" }),
  titleId: text("title_id").notNull().references(() => titles.id, { onDelete: "cascade" }),
  addedBy: uuid("added_by").references(() => profiles.id, { onDelete: "set null" }),
  addedAt: now("added_at"),
  /** Services that already had it when it was added, so only new arrivals notify. */
  knownServices: text("known_services").array().notNull().default(sql`'{}'::text[]`),
}, (t) => [primaryKey({ columns: [t.listId, t.titleId] })]);

export const titleStates = pgTable("title_states", {
  profileId: profileRef(),
  titleId: text("title_id").notNull().references(() => titles.id, { onDelete: "cascade" }),
  watchedAt: at("watched_at"),
  /** -1 not for me, 1 liked, 2 loved */
  rating: integer("rating"),
}, (t) => [primaryKey({ columns: [t.profileId, t.titleId] })]);

/** Season and episode are 0 for movies. */
export const progress = pgTable("progress", {
  profileId: profileRef(),
  titleId: text("title_id").notNull().references(() => titles.id, { onDelete: "cascade" }),
  season: integer("season").notNull().default(0),
  episode: integer("episode").notNull().default(0),
  positionSec: integer("position_sec").notNull(),
  durationSec: integer("duration_sec").notNull(),
  completed: boolean("completed").notNull().default(false),
  providerId: text("provider_id").notNull(),
  source: text("source").$type<"player" | "manual">().notNull(),
  updatedAt: now("updated_at"),
}, (t) => [
  primaryKey({ columns: [t.profileId, t.titleId, t.season, t.episode] }),
  index("progress_recent_idx").on(t.profileId, t.updatedAt),
]);

/** Append-only viewing history. `seconds` is what was newly watched in that sitting. */
export const viewingHistory = pgTable("viewing_history", {
  id: uuid("id").primaryKey().defaultRandom(),
  profileId: profileRef(),
  titleId: text("title_id").notNull().references(() => titles.id, { onDelete: "cascade" }),
  season: integer("season").notNull().default(0),
  episode: integer("episode").notNull().default(0),
  providerId: text("provider_id").notNull(),
  seconds: integer("seconds").notNull(),
  at: now("at"),
}, (t) => [index("history_recent_idx").on(t.profileId, t.at)]);

export const notifications = pgTable("notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  profileId: profileRef(),
  kind: text("kind").$type<"available" | "leaving" | "renewal" | "party" | "list">().notNull(),
  body: text("body").notNull(),
  href: text("href").notNull(),
  dedupeKey: text("dedupe_key").notNull(),
  readAt: at("read_at"),
  createdAt: now("created_at"),
}, (t) => [
  uniqueIndex("notifications_dedupe_idx").on(t.profileId, t.dedupeKey),
  index("notifications_recent_idx").on(t.profileId, t.createdAt),
]);

/* ---------- Watch Together ---------- */

export const parties = pgTable("parties", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  hostId: uuid("host_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  titleId: text("title_id").notNull().references(() => titles.id, { onDelete: "cascade" }),
  startsAt: at("starts_at").notNull(),
  /** Shared playhead: position at `stateAt`, advancing in real time while playing. */
  playing: boolean("playing").notNull().default(false),
  positionSec: real("position_sec").notNull().default(0),
  stateAt: now("state_at"),
  createdAt: now("created_at"),
});

export const partyMembers = pgTable("party_members", {
  partyId: uuid("party_id").notNull().references(() => parties.id, { onDelete: "cascade" }),
  profileId: profileRef(),
  ready: boolean("ready").notNull().default(false),
  lastSeenAt: now("last_seen_at"),
}, (t) => [primaryKey({ columns: [t.partyId, t.profileId] })]);

export const partyMessages = pgTable("party_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  partyId: uuid("party_id").notNull().references(() => parties.id, { onDelete: "cascade" }),
  profileId: profileRef(),
  body: text("body").notNull(),
  createdAt: now("created_at"),
}, (t) => [index("party_messages_idx").on(t.partyId, t.createdAt)]);
