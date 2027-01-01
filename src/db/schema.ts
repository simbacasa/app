import type { HouseNote } from "@/lib/house-notes";
import type { RecurringMandatoryCost } from "@/lib/accommodation-cost";
import type { StickerPreferences } from "@/lib/profile-sticker";
import type { EmailDesign } from "@/lib/transactional-email/render";
import type { ReportCategory } from "@/lib/report-categories";
import type { UtilityStatus } from "@/lib/utilities";
import type { HomeAmenity, PropertyDetails } from "@/lib/property-details";
import { sql } from "drizzle-orm";
import type { ApplicationProfile } from "@/lib/application-profile";
import type { ProfileAnswers } from "@/lib/profile-prompts";
import {
  pgTable, serial, integer, text, boolean, real, bigint, timestamp,
  jsonb, index, uniqueIndex, check, primaryKey, uuid, customType, type AnyPgColumn,
} from "drizzle-orm/pg-core";

/**
 * All calendar dates are INTEGER day numbers (see src/lib/dates.ts).
 * All date intervals are half-open: [start_day, end_day), nights = end - start.
 */

/**
 * PostGIS geography point, stored as WGS84 (SRID 4326).
 *
 * A real spatial type, so distance queries ("within 5km of here") are exact and
 * index-backed by GiST rather than the bounding-box approximation a plain
 * lat/lng pair forces. SimbaCasa needs that for listings now and for people and
 * events discovery later.
 *
 * Declared as `customType` returning a bare name because drizzle-kit quotes any
 * dataType() containing parentheses as an identifier, which produces invalid
 * DDL. The column's real type is set by drizzle/migrations/0001_postgis.sql,
 * which converts it to geography(Point,4326) and adds the GiST index.
 */
const geographyPoint = customType<{ data: { lat: number; lng: number }; driverData: string }>({
  dataType: () => "text",
  toDriver: (value) => `SRID=4326;POINT(${value.lng} ${value.lat})`,
});

/* ------------------------------------------------------------------ users */

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  accountEmail: text("account_email").unique("users_account_email_unique"),
  accountEmailVerifiedAt: timestamp("account_email_verified_at", { withTimezone: true }),
  accountEmailRequired: boolean("account_email_required").notNull().default(true),
  name: text("name"),
  image: text("image"),
  profileSticker: jsonb("profile_sticker").$type<StickerPreferences>().default(sql`jsonb_build_object(
    'colour', (ARRAY['ivory', 'sage', 'blue', 'lavender', 'peach', 'buttermilk'])[nextval('profile_sticker_colour_sequence')::integer],
    'pattern', 'plain'
  )`),

  /**
   * The Telegram account this person signs in with. Numeric and permanent,
   * unlike the username, so it is the identity everything else hangs off.
   */
  telegramId: bigint("telegram_id", { mode: "number" }).unique(),

  // The Telegram @username, copied from Telegram on every sign-in — never
  // typed in — and required before posting or revealing another's contact.
  telegramHandle: text("telegram_handle"),
  /**
   * No longer used: Telegram is the only contact. Kept so the version of the
   * site still live (which reads it) keeps working against this database;
   * drop it once the new version is deployed.
   */
  whatsappNumber: text("whatsapp_number"),

  /** A few lines about themselves, shown on their profile. */
  bio: text("bio"),
  /** Optional link to their Instagram or other social profile; members only. See src/lib/social-link.ts. */
  socialUrl: text("social_url"),
  profileAnswers: jsonb("profile_answers").$type<ProfileAnswers>().notNull().default({}),

  /* ---- Joining: every member is invited by another one (or was already in
     the Telegram group). An admin approves each new person. */

  /** pending → member, or rejected. Only members can post or contact people. */
  memberStatus: text("member_status", { enum: ["pending", "member", "rejected"] })
    .notNull().default("pending"),
  /** The secret in this member's personal invite link, /join/<code>. */
  inviteCode: text("invite_code").unique(),
  invitationsDisabled: boolean("invitations_disabled").notNull().default(false),
  invitationHistoryHidden: boolean("invitation_history_hidden").notNull().default(false),
  invitationNoticeClaimedAt: timestamp("invitation_notice_claimed_at", { withTimezone: true }),
  /** Whose invite link they joined through. Null for founding group members. */
  invitedById: text("invited_by_id").references((): AnyPgColumn => users.id, { onDelete: "set null" }),
  communityActivationRequired: boolean("community_activation_required").notNull().default(true),
  communityEntrySource: text("community_entry_source", { enum: ["telegram", "invitation"] }),
  applicationFollowupQuestion: text("application_followup_question"),
  applicationFollowupRequestedAt: timestamp("application_followup_requested_at", { withTimezone: true }),
  applicationFollowupAnswer: text("application_followup_answer"),
  applicationFollowupAnsweredAt: timestamp("application_followup_answered_at", { withTimezone: true }),
  communityApprovedAt: timestamp("community_approved_at", { withTimezone: true }),
  communityLaunchWaivedAt: timestamp("community_launch_waived_at", { withTimezone: true }),
  communityActivatedAt: timestamp("community_activated_at", { withTimezone: true }),
  joinRequestedAt: timestamp("join_requested_at", { withTimezone: true }),
  /** Onboarding answers visible only to the applicant and admin reviewers. */
  applicationProfile: jsonb("application_profile").$type<ApplicationProfile>(),
  onboardingProfileAt: timestamp("onboarding_profile_at", { withTimezone: true }),
  houseRulesAcceptedAt: timestamp("house_rules_accepted_at", { withTimezone: true }),
  onboardingReturnPath: text("onboarding_return_path"),
  onboardingCompletedAt: timestamp("onboarding_completed_at", { withTimezone: true }),
  reviewedById: text("reviewed_by_id").references((): AnyPgColumn => users.id, { onDelete: "set null" }),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),

  /* ---- ID check: needed before publishing an offer or a search. The photos
     are kept only until an admin has looked at them, then deleted; all that
     stays is when and by whom. */

  idCheckStatus: text("id_check_status", { enum: ["none", "submitted", "verified", "rejected"] })
    .notNull().default("none"),
  /** Private storage keys of the ID photo and the selfie. Null once checked. */
  idDocKey: text("id_doc_key"),
  idSelfieKey: text("id_selfie_key"),
  idSubmittedAt: timestamp("id_submitted_at", { withTimezone: true }),
  idVerificationMethod: text("id_verification_method", { enum: ["manual", "didit", "stripe"] }),
  idCheckedAt: timestamp("id_checked_at", { withTimezone: true }),
  idCheckedById: text("id_checked_by_id").references((): AnyPgColumn => users.id, { onDelete: "set null" }),

  isAdmin: boolean("is_admin").notNull().default(false),
  /** Whether the bot can send them notifications: unknown, ok (pressed Start), or blocked (Telegram said no). */
  websiteLanguage: text("website_language", { enum: ["en", "de"] }),
  telegramLanguage: text("telegram_language", { enum: ["en", "de"] }),
  botDmStatus: text("bot_dm_status", { enum: ["unknown", "ok", "blocked"] }).notNull().default("unknown"),
  isBanned: boolean("is_banned").notNull().default(false),

  /** Last sign-in or visit, recorded at most once a day (src/lib/auth.ts). */
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  /** When we warned them that their unused account will be deleted. */
  inactivityWarnedAt: timestamp("inactivity_warned_at", { withTimezone: true }),

  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("idx_users_invited_by").on(t.invitedById),
  index("idx_users_member_status").on(t.memberStatus),
  // Empty strings would pass a NOT NULL check but are not a usable handle.
  check(
    "ck_users_contact_nonempty",
    sql`(${t.telegramHandle} IS NULL OR length(trim(${t.telegramHandle})) > 0)
    AND (${t.whatsappNumber} IS NULL OR length(trim(${t.whatsappNumber})) > 0)`,
  ),
]);

/* ------------------------------------------- better-auth managed tables */

/**
 * These four tables are written by better-auth, which passes JavaScript Date
 * objects — so their time columns are real timestamps, not the epoch-integer
 * `bigint` used elsewhere in this schema. Our own tables keep bigint because
 * we control those writes; mixing the two here would mean casting on every
 * insert better-auth makes.
 */

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("idx_sessions_user").on(t.userId)]);

export const accounts = pgTable("accounts", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  /** Required by better-auth 1.7+: the OIDC issuer the account came from. */
  issuer: text("issuer").notNull().default(""),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  idToken: text("id_token"),
  password: text("password"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("idx_accounts_user").on(t.userId),
  uniqueIndex("uq_accounts_provider").on(t.providerId, t.accountId),
]);

export const verifications = pgTable("verifications", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("idx_verifications_identifier").on(t.identifier)]);

/* --------------------------------------------------------------- listings */

export const listingCities = pgTable("listing_cities", {
  id: serial("id").primaryKey(),
  providerId: text("provider_id").notNull().unique(),
  name: text("name").notNull(),
  country: text("country").notNull(),
  lat: real("lat").notNull(),
  lng: real("lng").notNull(),
});

export const listingNeighbourhoods = pgTable("listing_neighbourhoods", {
  id: serial("id").primaryKey(),
  cityId: integer("city_id").notNull().references(() => listingCities.id),
  name: text("name").notNull(),
});

export const listings = pgTable("listings", {
  id: serial("id").primaryKey(),
  hostId: text("host_id").notNull().references(() => users.id, { onDelete: "cascade" }),

  title: text("title").notNull(),
  description: text("description"),
  /** Short description, up to 160 characters, shown to everyone including visitors. See src/lib/visibility.ts. */
  summary: text("summary"),
  swapDestination: text("swap_destination"),
  /** Only as a swap: no rent and no costs. Without dates, the start is the day it was posted and the two sides agree the rest. */
  swapOnly: boolean("swap_only").notNull().default(false),

  // Geocoded once at save time, then never again. Anywhere in the world.
  address: text("address").notNull(),
  /** City and country (ISO code, e.g. "DE") the address is in. */
  cityId: integer("city_id").references(() => listingCities.id),
  neighbourhoodId: integer("neighbourhood_id"),
  neighbourhood: text("neighbourhood"),
  privateAddress: text("private_address"),
  locationIsCoarse: boolean("location_is_coarse").notNull().default(false),
  city: text("city").notNull().default("Berlin"),
  country: text("country").notNull().default("DE"),
  /** ISO 4217, from the country. Every price on the listing is in it. */
  currency: text("currency").notNull().default("EUR"),
  lat: real("lat").notNull(),
  lng: real("lng").notNull(),
  /** PostGIS point kept in step with lat/lng, for distance queries. */
  location: geographyPoint("location").notNull(),

  // Money is always integer cents; never a float.
  //
  // A host can quote any combination of these — many offer a nightly rate for
  // short stays and a cheaper monthly one for long stays. At least one must be
  // set; search picks whichever suits the requested stay.
  fixedStayCents: integer("fixed_stay_cents"),
  fixedStayStartDay: integer("fixed_stay_start_day"),
  fixedStayEndDay: integer("fixed_stay_end_day"),
  openEndedStartDay: integer("open_ended_start_day"),
  fixedStayPrice: jsonb("fixed_stay_price").$type<{ cents: number; startDay: number; endDay: number }>(),
  priceNightCents: integer("price_night_cents"),
  priceWeekCents: integer("price_week_cents"),
  priceMonthCents: integer("price_month_cents"),
  // The cheapest available rate normalised to one night, denormalised at write
  // so budget filtering and sorting stay a single indexed integer compare.
  pricePerNightCents: integer("price_per_night_cents").notNull(),

  roomType: text("room_type", { enum: ["whole_flat", "shared"] }).notNull(),
  flatmateCount: integer("flatmate_count"),
  maxGuests: integer("max_guests"),

  flintaOnly: boolean("flinta_only").notNull().default(false),
  furnishing: text("furnishing").$type<PropertyDetails["furnishing"]>(),
  wifi: boolean("wifi"),
  workspace: boolean("workspace"),
  elevator: boolean("elevator"),
  stepFreeEntrance: boolean("step_free_entrance"),
  balcony: boolean("balcony"),
  bathtub: boolean("bathtub"),
  washer: boolean("washer"),
  dishwasher: boolean("dishwasher"),
  terrace: boolean("terrace"),
  garden: boolean("garden"),
  smokingIndoors: boolean("smoking_indoors"),
  propertyDetails: jsonb("property_details").$type<PropertyDetails>(),
  utilitiesIncluded: boolean("utilities_included"),
  utilityStatus: text("utility_status").$type<UtilityStatus>(),
  mandatoryCosts: text("mandatory_costs"),
  oneTimeMandatoryCostCents: integer("one_time_mandatory_cost_cents"),
  recurringMandatoryCost: jsonb("recurring_mandatory_cost").$type<RecurringMandatoryCost>(),
  depositCents: integer("deposit_cents").notNull().default(0), // 0 == no deposit

  // Hard requirements for many seekers, so requests can filter on them: a
  // third of Berlin long-term searches in the group ask for Anmeldung.
  anmeldung: boolean("anmeldung").notNull().default(false),
  petsAllowed: boolean("pets_allowed").notNull().default(false),

  // Host's stay bounds. NULL == unconstrained.
  minNights: integer("min_nights"),
  maxNights: integer("max_nights"),

  status: text("status", {
    enum: ["draft", "published", "paused", "taken", "hidden", "archived"],
  }).notNull().default("draft"),
  launchEntitled: boolean("launch_entitled").notNull().default(false),
  availabilityConfirmedAt: timestamp("availability_confirmed_at", { withTimezone: true }),
  correctionBaseline: jsonb("correction_baseline").$type<{ title: string; description: string | null; summary: string | null }>(),
  /** Set while status is "paused": availability not confirmed in time. */
  pausedReason: text("paused_reason", { enum: ["confirmation", "pricing_review", "membership_expiry"] }),
  hiddenByMemberSuspension: boolean("hidden_by_member_suspension").notNull().default(false),


  /** When the host ticked the Fair Rent Pledge. Null on listings from before it. */
  fairRentPledgedAt: timestamp("fair_rent_pledged_at", { withTimezone: true }),
  /** The bot's post about it in the group, so it can be taken down. */
  allowPublicSharing: boolean("allow_public_sharing").notNull().default(false),
  shareOnTelegram: boolean("share_on_telegram").notNull().default(false),
  telegramMessageId: bigint("telegram_message_id", { mode: "number" }),

  matchChangedAt: bigint("match_changed_at", { mode: "number" }).notNull().default(0),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
  updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
  /** Set by the database when the status becomes taken or archived. */
  endedAt: timestamp("ended_at", { withTimezone: true }),
}, (t) => [
  index("idx_listings_status").on(t.status, t.updatedAt),
  index("idx_listings_price").on(t.pricePerNightCents),
  index("idx_listings_host").on(t.hostId),
  check(
    "ck_listings_nights",
    sql`(${t.minNights} IS NULL OR ${t.minNights} >= 1)
    AND (${t.maxNights} IS NULL OR ${t.maxNights} >= 1)
    AND (${t.minNights} IS NULL OR ${t.maxNights} IS NULL OR ${t.minNights} <= ${t.maxNights})`,
  ),
  // flatmate_count is present exactly when the room is shared.
  check(
    "ck_listings_shared",
    sql`${t.roomType} = 'shared' OR ${t.flatmateCount} IS NULL`,
  ),
  check(
    "ck_listings_money",
    sql`(${t.priceNightCents} IS NULL OR ${t.priceNightCents} >= 0)
    AND (${t.priceWeekCents} IS NULL OR ${t.priceWeekCents} >= 0)
    AND (${t.priceMonthCents} IS NULL OR ${t.priceMonthCents} >= 0)
    AND ${t.pricePerNightCents} >= 0 AND ${t.depositCents} >= 0`,
  ),
  // A listing with no price at all is not an offer, unless it is only there as a swap.
  check(
    "ck_listings_pricing_model",
    sql`(
      ${t.swapOnly} AND ${t.swapDestination} IS NOT NULL AND ${t.fixedStayPrice} IS NULL
      AND num_nonnulls(${t.priceNightCents}, ${t.priceWeekCents}, ${t.priceMonthCents}) = 0
    ) OR (
      NOT ${t.swapOnly} AND ${t.fixedStayPrice} IS NULL
      AND num_nonnulls(${t.priceNightCents}, ${t.priceWeekCents}, ${t.priceMonthCents}) > 0
    ) OR (
      NOT ${t.swapOnly} AND ${t.fixedStayPrice} IS NOT NULL
      AND num_nonnulls(${t.priceNightCents}, ${t.priceWeekCents}, ${t.priceMonthCents}) = 0
      AND jsonb_typeof(${t.fixedStayPrice}) = 'object'
      AND (${t.fixedStayPrice} ?& ARRAY['cents', 'startDay', 'endDay'])
      AND (${t.fixedStayPrice}->>'cents')::integer >= 0
      AND (${t.fixedStayPrice}->>'startDay')::integer < (${t.fixedStayPrice}->>'endDay')::integer
    )`,
  ),
  check("ck_listings_guests", sql`${t.maxGuests} >= 1`),
]);

/* ---------------------------------------------------- availability blocks */

/**
 * Blocks for one listing are kept DISJOINT AND NON-ADJACENT by mergeBlocks().
 * Matching assumes each block is a maximal contiguous run: adjacent blocks
 * [10,20) and [20,30) stored separately would each show only 10 nights and
 * would wrongly fail a 15-night minimum stay.
 */
export const availabilityBlocks = pgTable("availability_blocks", {
  id: serial("id").primaryKey(),
  listingId: integer("listing_id")
    .notNull()
    .references(() => listings.id, { onDelete: "cascade" }),

  startDay: integer("start_day").notNull(),
  endDay: integer("end_day").notNull(),
}, (t) => [
  index("idx_blocks_listing_range").on(t.listingId, t.startDay, t.endDay),
  index("idx_blocks_range").on(t.startDay, t.endDay),
  check("ck_blocks_order", sql`${t.endDay} > ${t.startDay}`),
]);

/**
 * Days the host marked "maybe available".
 *
 * These are treated IDENTICALLY to normal availability for all matching and
 * filtering. The distinction is purely informational: the seeker sees that the
 * host isn't certain, and the two of them sort it out in chat.
 */
export const flexibleDays = pgTable("flexible_days", {
  listingId: integer("listing_id")
    .notNull()
    .references(() => listings.id, { onDelete: "cascade" }),
  day: integer("day").notNull(),
}, (t) => [primaryKey({ columns: [t.listingId, t.day] })]);

/* ----------------------------------------------------------------- photos */

export const listingPhotos = pgTable("listing_photos", {
  id: serial("id").primaryKey(),
  listingId: integer("listing_id")
    .notNull()
    .references(() => listings.id, { onDelete: "cascade" }),
  r2Key: text("r2_key").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
}, (t) => [index("idx_photos_listing").on(t.listingId, t.sortOrder)]);

/* -------------------------------------------------- contact reveals, abuse */

export const contactReveals = pgTable("contact_reveals", {
  id: serial("id").primaryKey(),
  viewerId: text("viewer_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  listingId: integer("listing_id")
    .references(() => listings.id, { onDelete: "cascade" }),
  requestId: integer("request_id").references(() => housingRequests.id, { onDelete: "cascade" }),
  memberId: text("member_id").references(() => users.id, { onDelete: "cascade" }),
  revealedAt: bigint("revealed_at", { mode: "number" }).notNull(),
}, (t) => [
  index("idx_reveals_viewer_time").on(t.viewerId, t.revealedAt),
  check("contact_reveal_one_target", sql`num_nonnulls(${t.listingId}, ${t.requestId}, ${t.memberId}) = 1`),
  index("idx_reveals_request").on(t.requestId),
  index("idx_reveals_listing").on(t.listingId),
]);

/** Homes and searches a member keeps. A deleted post leaves its row behind, so the list can say so. */
export const savedPosts = pgTable("saved_posts", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: text("kind", { enum: ["offer", "search"] }).notNull(),
  listingId: integer("listing_id").references(() => listings.id, { onDelete: "set null" }),
  requestId: integer("request_id").references(() => housingRequests.id, { onDelete: "set null" }),
  savedAt: timestamp("saved_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("saved_posts_offer").on(t.userId, t.listingId),
  uniqueIndex("saved_posts_search").on(t.userId, t.requestId),
  index("idx_saved_posts_listing").on(t.listingId),
  index("idx_saved_posts_request").on(t.requestId),
  check("saved_post_kind", sql`(${t.kind} = 'offer' AND ${t.requestId} IS NULL) OR (${t.kind} = 'search' AND ${t.listingId} IS NULL)`),
]);

/** A host's short notes about their home, for the guests they share them with. */
export const houseGuides = pgTable("house_guides", {
  listingId: integer("listing_id").primaryKey().references(() => listings.id, { onDelete: "cascade" }),
  notes: jsonb("notes").$type<HouseNote[]>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** One row per stay whose guest was shown the guide. Closed again with `open`, so the guest's own note stays. */
export const houseGuideShares = pgTable("house_guide_shares", {
  arrangementId: uuid("arrangement_id").primaryKey(),
  listingId: integer("listing_id").notNull().references(() => listings.id, { onDelete: "cascade" }),
  guestId: text("guest_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  open: boolean("open").notNull().default(true),
  /** A few words the guest leaves for the host. */
  guestNote: text("guest_note"),
  guestNoteAt: timestamp("guest_note_at", { withTimezone: true }),
  sharedAt: timestamp("shared_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("idx_house_guide_shares_listing").on(t.listingId), index("idx_house_guide_shares_guest").on(t.guestId)]);

export const supportRequests = pgTable("support_requests", {
  id: uuid("id").primaryKey(),
  accountId: text("account_id").references(() => users.id, { onDelete: "cascade" }),
  replyEmail: text("reply_email").notNull(),
  topic: text("topic", { enum: ["general", "account", "technical", "concern", "feedback"] }).notNull(),
  message: text("message").notNull(),
  context: text("context", { enum: ["application", "identity", "activation", "membership"] }),
  status: text("status", { enum: ["new", "in-progress", "resolved"] }).notNull().default("new"),
  notes: text("notes").notNull().default(""),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  notifiedAt: timestamp("notified_at", { withTimezone: true }),
}, (t) => [index("idx_support_requests_date").on(t.createdAt)]);

/** Short-lived counts for rate limits: hourly for contact forms, daily for paid services (src/lib/daily-count.ts). */
export const supportRateLimits = pgTable("support_rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, (t) => [index("idx_support_rate_expiry").on(t.expiresAt)]);

export const reports = pgTable("reports", {
  id: serial("id").primaryKey(),
  /** Null once the reporter deleted their account: the report itself is kept. */
  reporterId: text("reporter_id").references(() => users.id, { onDelete: "set null" }),
  /** Null on a report about a member, and once the reported post is deleted: the report itself is kept. */
  listingId: integer("listing_id").references(() => listings.id, { onDelete: "set null" }),
  requestId: integer("request_id").references((): AnyPgColumn => housingRequests.id, { onDelete: "set null" }),
  reportedMemberId: text("reported_member_id").references(() => users.id, { onDelete: "set null" }),
  /** A report about a stay review. Null once that review is deleted. */
  reviewId: integer("review_id").references((): AnyPgColumn => reviews.id, { onDelete: "set null" }),
  /** They say the stay never took place, so the review is hidden until HQ has decided. */
  stayDenied: boolean("stay_denied").notNull().default(false),
  /** What HQ asked the person who wrote the review, and their answer. */
  writerQuestion: text("writer_question"),
  writerAskedAt: timestamp("writer_asked_at", { withTimezone: true }),
  writerSide: text("writer_side"),
  memberReport: boolean("member_report").notNull().default(false),
  inProgress: boolean("in_progress").notNull().default(false),
  internalNotes: text("internal_notes").notNull().default(""),
  notificationQueued: boolean("notification_queued").notNull().default(false),
  notifiedAt: timestamp("notified_at", { withTimezone: true }),
  category: text("category").$type<ReportCategory>(),
  reason: text("reason").notNull(),
  status: text("status", { enum: ["open", "actioned", "dismissed"] })
    .notNull()
    .default("open"),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
  resolvedAt: bigint("resolved_at", { mode: "number" }),
}, (t) => [
  index("idx_reports_status").on(t.status, t.createdAt),
  uniqueIndex("uq_reports_reporter_listing").on(t.reporterId, t.listingId),
  uniqueIndex("uq_reports_reporter_request").on(t.reporterId, t.requestId),
  uniqueIndex("uq_reports_reporter_review").on(t.reporterId, t.reviewId),
  index("idx_reports_category_date").on(t.category, t.createdAt),
  uniqueIndex("uq_reports_member_reporter").on(t.reporterId, t.reportedMemberId).where(sql`${t.memberReport}`),
  check("report_one_target", sql`num_nonnulls(${t.listingId}, ${t.requestId}) <= CASE WHEN ${t.memberReport} THEN 0 ELSE 1 END`),
  check("report_category_matches_target", sql`
    ${t.category} IS NULL
    OR (${t.requestId} IS NULL AND ${t.category} IN ('scam', 'outdated', 'no_permission', 'commercial_offer', 'unfair_price', 'other'))
    OR (${t.listingId} IS NULL AND ${t.category} IN ('scam', 'outdated', 'misleading_search', 'commercial_search', 'inappropriate_search', 'other'))
  `),
  check("report_other_requires_details", sql`${t.category} IS DISTINCT FROM 'other' OR ${t.reason} ~ '[^[:space:]]'`),
]);

/* --------------------------------------------------------------- requests */

/**
 * Someone looking for a place: the seeker's side of a listing.
 *
 * A request is an area and a stay, not an address. It expires on its own once
 * check-out has passed — see effectiveStatus() in src/lib/requests.ts — so
 * nobody has to repost or clean up.
 */
export const housingRequests = pgTable("housing_requests", {
  id: serial("id").primaryKey(),
  seekerId: text("seeker_id").notNull().references(() => users.id, { onDelete: "cascade" }),

  /** The city searched in, its country (ISO code) and its centre. */
  city: text("city").notNull().default("Berlin"),
  country: text("country").notNull().default("DE"),
  /** ISO 4217, from the country: the budget is in it. */
  currency: text("currency").notNull().default("EUR"),
  cityLat: real("city_lat").notNull().default(52.52),
  cityLng: real("city_lng").notNull().default(13.405),
  /** Optional: why they're coming, what they'll be doing. Null == none. */
  note: text("note"),
  /** Preferred neighbourhoods. Empty == anywhere in the city. */
  areas: text("areas").array().notNull().default(sql`'{}'::text[]`),

  // Half-open [check_in, check_out), like every other interval here.
  checkIn: integer("check_in").notNull(),
  checkOut: integer("check_out"),
  openEndedMinimumNights: integer("open_ended_minimum_nights"),
  requestedPeriods: jsonb("requested_periods").$type<{ startDay: number; endDay: number }[]>(),
  coveredPeriods: jsonb("covered_periods").$type<{ startDay: number; endDay: number }[]>(),
  flexibleDuration: jsonb("flexible_duration").$type<import("@/lib/flexible-search").FlexibleDuration>(),
  datesFlexible: boolean("dates_flexible").notNull().default(false),

  roomType: text("room_type", { enum: ["whole_flat", "shared", "either"] }).notNull(),
  guests: integer("guests").notNull().default(1),
  withChildren: boolean("with_children").notNull().default(false),
  withPets: boolean("with_pets").notNull().default(false),

  // Optional. Integer cents for one period, like listing prices.
  maxBudgetCents: integer("max_budget_cents"),
  budgetPeriod: text("budget_period", { enum: ["night", "week", "month", "total"] }),
  matchNotificationMode: text("match_notification_mode", { enum: ["instant", "daily", "off"] }).notNull().default("off"),
  matchNotificationTransport: text("match_notification_transport", { enum: ["email", "telegram", "both"] }),
  matchNotificationSince: bigint("match_notification_since", { mode: "number" }),
  budgetStartDay: integer("budget_start_day"),
  budgetEndDay: integer("budget_end_day"),

  needsAnmeldung: boolean("needs_anmeldung").notNull().default(false),
  preferredAmenities: text("preferred_amenities").array().$type<HomeAmenity[]>().notNull().default(sql`'{}'::text[]`),
  flintaOnly: boolean("flinta_only").notNull().default(false),

  /** An optional published home the seeker offers as a swap. */
  swapListingId: integer("swap_listing_id").references(() => listings.id, { onDelete: "set null" }),

  status: text("status", { enum: ["open", "paused", "found", "closed", "expired", "hidden"] }).notNull().default("open"),
  launchEntitled: boolean("launch_entitled").notNull().default(false),
  availabilityConfirmedAt: timestamp("availability_confirmed_at", { withTimezone: true }),
  correctionBaseline: jsonb("correction_baseline").$type<{ note: string | null }>(),
  /** Set while status is "paused": availability not confirmed in time. */
  pausedReason: text("paused_reason", { enum: ["confirmation", "membership_expiry"] }),
  hiddenByMemberSuspension: boolean("hidden_by_member_suspension").notNull().default(false),

  /** The bot's post about it in the group, so it can be taken down. */
  allowPublicSharing: boolean("allow_public_sharing").notNull().default(false),
  shareOnTelegram: boolean("share_on_telegram").notNull().default(false),
  telegramMessageId: bigint("telegram_message_id", { mode: "number" }),

  createdAt: bigint("created_at", { mode: "number" }).notNull(),
  updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
  /** Set by the database when the status becomes found, closed or expired. */
  endedAt: timestamp("ended_at", { withTimezone: true }),
}, (t) => [
  index("idx_requests_seeker").on(t.seekerId, t.updatedAt),
  index("idx_requests_open").on(t.status, t.checkOut),
  check("ck_requests_dates", sql`${t.checkOut} > ${t.checkIn}`),
  check("ck_requests_guests", sql`${t.guests} >= 1`),
  // A budget means nothing without its period, and vice versa.
  check(
    "ck_requests_budget",
    sql`(${t.maxBudgetCents} IS NULL) = (${t.budgetPeriod} IS NULL)
    AND (${t.maxBudgetCents} IS NULL OR ${t.maxBudgetCents} >= 0)`,
  ),
]);

/* --------------------------------------------------------- stays, reviews */

/**
 * Who stayed where: recorded when a host marks a place taken, so host and
 * guest can review each other. A place can be taken many times.
 */
export const housingRequestPeriods = pgTable("housing_request_periods", {
  requestId: integer("request_id").notNull().references(() => housingRequests.id, { onDelete: "cascade" }),
  kind: text("kind", { enum: ["requested", "covered"] }).notNull(),
  ordinal: integer("ordinal").notNull(),
  startDay: integer("start_day").notNull(),
  endDay: integer("end_day").notNull(),
}, (table) => [
  primaryKey({ columns: [table.requestId, table.kind, table.ordinal] }),
  check("housing_request_periods_kind_check", sql`${table.kind} IN ('requested', 'covered')`),
  check("housing_request_periods_ordinal_check", sql`${table.ordinal} >= 1`),
  check("housing_request_periods_check", sql`${table.endDay} > ${table.startDay}`),
]);

export const matchNotificationDeliveries = pgTable("match_notification_deliveries", {
  id: serial("id").primaryKey(),
  memberId: text("member_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  channel: text("channel", { enum: ["instant", "digest"] }).notNull(),
  transport: text("transport", { enum: ["email", "telegram"] }).notNull().default("telegram"),
  deliveryDay: integer("delivery_day").notNull(),
  state: text("state", { enum: ["uncertain", "sent", "retry"] }).notNull(),
  retryAt: timestamp("retry_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("idx_match_notification_deliveries_member").on(table.memberId, table.channel, table.deliveryDay)]);

/** What each member chose for search alerts, when, and the text they saw. Rows are only added. */
export const searchAlertConsents = pgTable("search_alert_consents", {
  id: serial("id").primaryKey(),
  memberId: text("member_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  // Not a reference: the record stays when the search is deleted.
  requestId: integer("request_id").notNull(),
  mode: text("mode", { enum: ["instant", "daily", "off"] }).notNull(),
  transport: text("transport", { enum: ["email", "telegram", "both"] }),
  wording: text("wording"),
  source: text("source", { enum: ["settings", "stop_link"] }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("idx_search_alert_consents_member").on(table.memberId, table.createdAt),
  check("search_alert_consents_choice_check", sql`(${table.mode} = 'off') = (${table.transport} IS NULL) AND (${table.mode} = 'off') = (${table.wording} IS NULL)`),
]);

export const matchNotificationItems = pgTable("match_notification_items", {
  deliveryId: integer("delivery_id").notNull().references(() => matchNotificationDeliveries.id, { onDelete: "cascade" }),
  // Keep the numeric search reference when a search is removed so other searches cannot resend the same offer.
  requestId: integer("request_id").notNull(),
  listingId: integer("listing_id").notNull().references(() => listings.id, { onDelete: "cascade" }),
  quality: text("quality", { enum: ["exact", "near"] }).notNull(),
}, (table) => [primaryKey({ columns: [table.deliveryId, table.requestId, table.listingId] })]);

export const matchNotificationEditMatches = pgTable("match_notification_edit_matches", {
  requestId: integer("request_id").notNull().references(() => housingRequests.id, { onDelete: "cascade" }),
  listingId: integer("listing_id").notNull().references(() => listings.id, { onDelete: "cascade" }),
  consentSince: bigint("consent_since", { mode: "number" }).notNull(),
}, table => [primaryKey({ columns: [table.listingId, table.requestId] }),
  index("idx_match_notification_edit_matches_request").on(table.requestId)]);

export const stays = pgTable("stays", {
  id: serial("id").primaryKey(),
  // Kept if the place is later deleted: the reviews are about people.
  listingId: integer("listing_id").references(() => listings.id, { onDelete: "set null" }),
  listingTitle: text("listing_title").notNull(),
  hostId: text("host_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  /** A member, or null: someone outside SimbaCasa, or the host didn't say. */
  guestId: text("guest_id").references(() => users.id, { onDelete: "set null" }),
  guestOutside: boolean("guest_outside").notNull().default(false),
  /** The move-out day, as a day number. Reviews open on it; the bot asks the day after. */
  startsOn: integer("starts_on"),
  endsOn: integer("ends_on"),
  arrangementId: uuid("arrangement_id"),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  cancelledBy: text("cancelled_by", { enum: ["host", "guest"] }),
  /** That person says the stay didn't take place. */
  hostDeniedAt: timestamp("host_denied_at", { withTimezone: true }),
  guestDeniedAt: timestamp("guest_denied_at", { withTimezone: true }),
  /** HQ looked into it: the stay counts, whatever one of them says. */
  hqConfirmedAt: timestamp("hq_confirmed_at", { withTimezone: true }),
  denied: boolean("denied").notNull().generatedAlwaysAs(sql`hq_confirmed_at IS NULL AND (host_denied_at IS NOT NULL OR guest_denied_at IS NOT NULL)`),
  reviewRequestedAt: timestamp("review_requested_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("idx_stays_host").on(t.hostId), index("idx_stays_guest").on(t.guestId), index("idx_stays_arrangement").on(t.arrangementId).where(sql`${t.arrangementId} IS NOT NULL`)]);

/** The nights a stay took out of the home's availability, until the host puts them back. */
export const stayOfferNights = pgTable("stay_offer_nights", {
  id: serial("id").primaryKey(),
  stayId: integer("stay_id").notNull().references(() => stays.id, { onDelete: "cascade" }),
  startDay: integer("start_day").notNull(),
  endDay: integer("end_day").notNull(),
}, (t) => [
  index("idx_stay_offer_nights_stay").on(t.stayId),
  check("stay_offer_nights_order", sql`${t.endDay} > ${t.startDay}`),
]);

/** A stay the guest told us about. It becomes a row in `stays` once the host, or our team, confirms it. */
export const stayClaims = pgTable("stay_claims", {
  id: uuid("id").primaryKey().defaultRandom(),
  guestId: text("guest_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  hostId: text("host_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  listingId: integer("listing_id").references(() => listings.id, { onDelete: "set null" }),
  listingTitle: text("listing_title").notNull(),
  /** Day numbers. No endDay: the move-out day isn't known yet. */
  periods: jsonb("periods").$type<{ startDay: number; endDay: number | null }[]>().notNull(),
  answer: text("answer", { enum: ["confirmed", "declined"] }),
  answeredBy: text("answered_by", { enum: ["host", "team"] }),
  answeredAt: timestamp("answered_at", { withTimezone: true }),
  /** The stay it became. */
  arrangementId: uuid("arrangement_id"),
  teamAskedAt: timestamp("team_asked_at", { withTimezone: true }),
  teamNote: text("team_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("idx_stay_claims_host").on(t.hostId), index("idx_stay_claims_guest").on(t.guestId),
  check("stay_claims_two_people", sql`${t.guestId} <> ${t.hostId}`),
]);

/** "Did you find someone?", asked once when a post's last dates have passed and no stay was recorded. */
export const postOutcomes = pgTable("post_outcomes", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  listingId: integer("listing_id").unique().references(() => listings.id, { onDelete: "cascade" }),
  requestId: integer("request_id").unique().references(() => housingRequests.id, { onDelete: "cascade" }),
  /** The post's last dates. */
  startDay: integer("start_day").notNull(),
  endDay: integer("end_day").notNull(),
  answer: text("answer", { enum: ["yes", "no"] }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("idx_post_outcomes_user").on(t.userId),
  check("post_outcomes_one_post", sql`num_nonnulls(${t.listingId}, ${t.requestId}) = 1`),
  check("post_outcomes_order", sql`${t.endDay} > ${t.startDay}`),
]);

/** Written only: with so few stays per person, a star rating says little. */
export const reviews = pgTable("reviews", {
  id: serial("id").primaryKey(),
  /** Null, like the author, once the host who wrote it deleted their account. */
  stayId: integer("stay_id").references(() => stays.id, { onDelete: "cascade" }),
  /** Null: a former member. What the review still needs is in the three kept fields. */
  authorId: text("author_id").references(() => users.id, { onDelete: "cascade" }),
  subjectId: text("subject_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  arrangementId: uuid("arrangement_id"),
  /** For the team only. An unanswered question is null. */
  answers: jsonb("answers").$type<("yes" | "partly" | "no" | null)[]>(),
  recommendation: text("recommendation", { enum: ["absolutely", "maybe", "no"] }),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  hiddenAt: timestamp("hidden_at", { withTimezone: true }),
  /** The one public reply, by the person the review is about. */
  reply: text("reply"),
  repliedAt: timestamp("replied_at", { withTimezone: true }),
  /** HQ has looked at a "No". */
  hqSeenAt: timestamp("hq_seen_at", { withTimezone: true }),
  keptEndDay: integer("kept_end_day"),
  keptByHost: boolean("kept_by_host"),
  keptListingId: integer("kept_listing_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("uq_reviews_stay_author").on(t.stayId, t.authorId),
  uniqueIndex("uq_reviews_arrangement_author").on(t.arrangementId, t.authorId),
  check("reviews_arrangement_payload", sql`${t.arrangementId} IS NULL OR (${t.answers} IS NOT NULL AND jsonb_typeof(${t.answers}) = 'array' AND jsonb_array_length(${t.answers}) = 4 AND ${t.recommendation} IS NOT NULL AND ${t.recommendation} IN ('absolutely', 'maybe', 'no'))`),
  check("reviews_author_or_kept", sql`${t.authorId} IS NOT NULL OR (${t.keptEndDay} IS NOT NULL AND ${t.keptByHost} IS NOT NULL)`),
  index("idx_reviews_subject").on(t.subjectId, t.createdAt),
]);

/** What HQ still needs to know about a concern. Everything but the hold is only there once an account behind it is deleted. */
export type KeptStayDetails = {
  about?: string | null; /** Until that account goes too. */ aboutId?: string; title?: string; startsOn?: number | null; endsOn?: number | null; cancelled?: boolean;
  /** Kept for a specific legal claim. HQ looks at it again on that day (YYYY-MM-DD, Berlin). */
  hold?: { reason: string; until: string };
};

/**
 * Private feedback after a stay (docs/STAY_FEEDBACK.md). Host and guest each
 * check in once and can write any number of concerns; only admins ever read it.
 * "not_right" opens a flag for the team. While it is open or on hold it outlives both accounts (src/lib/account-deletion.ts).
 */
export const stayFeedback = pgTable("stay_feedback", {
  id: serial("id").primaryKey(),
  stayId: integer("stay_id").references(() => stays.id, { onDelete: "cascade" }),
  authorId: text("author_id").references(() => users.id, { onDelete: "cascade" }),
  keptDetails: jsonb("kept_details").$type<KeptStayDetails>(),
  role: text("role", { enum: ["host", "guest"] }).notNull(),
  mood: text("mood", { enum: ["great", "fine", "not_right"] }).notNull(),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  concernOnly: boolean("concern_only").notNull().default(false),
  flagOpen: boolean("flag_open").notNull().default(false),
  handledBy: text("handled_by").references(() => users.id, { onDelete: "set null" }),
  handledAt: timestamp("handled_at", { withTimezone: true }),
}, (t) => [
  uniqueIndex("uq_stay_feedback_stay_author").on(t.stayId, t.authorId).where(sql`NOT ${t.concernOnly}`),
  index("idx_stay_feedback_concerns").on(t.stayId, t.authorId).where(sql`${t.concernOnly}`),
  index("idx_stay_feedback_created").on(t.createdAt),
  check("stay_feedback_role", sql`${t.role} IN ('host', 'guest')`),
  check("stay_feedback_mood", sql`${t.mood} IN ('great', 'fine', 'not_right')`),
  check("stay_feedback_note_len", sql`${t.note} IS NULL OR char_length(${t.note}) <= 1000`),
]);

/* ------------------------------------------------ telegram distribution */

/** See drizzle/migrations/0013_telegram_posts.sql and src/lib/telegram-posts.ts. */
export const telegramPosts = pgTable("telegram_posts", {
  postKey: text("post_key").primaryKey(),
  chatId: text("chat_id"),
  messageId: bigint("message_id", { mode: "number" }),
  /** The group topic the message is in (src/lib/telegram-topics.ts). Null: no topic, or sent before topics were stored. */
  topicId: bigint("topic_id", { mode: "number" }),
  contentHash: text("content_hash"),
  state: text("state", { enum: ["pending", "sent", "unknown", "failed", "removed"] }).notNull().default("pending"),
  attempts: integer("attempts").notNull().default(0),
  lastError: text("last_error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("idx_telegram_posts_state").on(t.state)]);

/** See drizzle/migrations/0014_account_deletion.sql and src/lib/account-deletion.ts. */
export const deletionCleanup = pgTable("deletion_cleanup", {
  id: serial("id").primaryKey(),
  kind: text("kind", { enum: ["telegram_post", "r2_object", "didit_sandbox", "stripe_identity_sandbox"] }).notNull(),
  ref: text("ref").notNull(),
  bucket: text("bucket", { enum: ["photos", "id"] }),
  attempts: integer("attempts").notNull().default(0),
  lastError: text("last_error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  doneAt: timestamp("done_at", { withTimezone: true }),
  providerRequestedAt: timestamp("provider_requested_at", { withTimezone: true }),
});

/* ------------------------------------------- annual publishing membership */

/** Who may publish once charging has started (src/lib/publishing-rights.ts,
 * drizzle/migrations/0016_publishing_memberships.sql). Paid with Stripe: src/lib/stripe-membership.ts. */
export const publishingMemberships = pgTable("publishing_memberships", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  source: text("source", { enum: ["payment", "voluntary_contribution", "admin"] }).notNull(),
  externalRef: text("external_ref").unique(),
  amountCents: integer("amount_cents"),
  currency: text("currency"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("idx_memberships_user").on(t.userId, t.endsAt)]);

/** Each time an admin opened someone's ID photos (src/lib/id-check.ts). */
export const idCheckViews = pgTable("id_check_views", {
  id: serial("id").primaryKey(),
  adminId: text("admin_id").references(() => users.id, { onDelete: "set null" }),
  subjectId: text("subject_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  viewedAt: timestamp("viewed_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("idx_id_check_views_subject").on(t.subjectId, t.viewedAt)]);

/** Bot messages sent once per person (src/lib/member-notices.ts). */
export const botNotices = pgTable("bot_notices", {
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  noticeKey: text("notice_key").notNull(),
  outcome: text("outcome", { enum: ["sending", "sent", "blocked"] }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.userId, t.noticeKey] })]);

export type Listing = typeof listings.$inferSelect;
export type NewListing = typeof listings.$inferInsert;
export type AvailabilityBlock = typeof availabilityBlocks.$inferSelect;
export type User = typeof users.$inferSelect;

export const membershipBilling = pgTable("membership_billing", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  customerId: text("customer_id").unique(),
  subscriptionId: text("subscription_id").unique(),
  checkoutId: text("checkout_id").unique(),
  status: text("status").notNull().default("pending"),
  email: text("email").notNull(),
  locale: text("locale", { enum: ["en", "de"] }).notNull(),
  consentVersion: text("consent_version").notNull(),
  consentAt: timestamp("consent_at", { withTimezone: true }).notNull(),
  contributionCents: integer("contribution_cents").notNull(),
  billingInterval: text("billing_interval", { enum: ["month", "year"] }).notNull().default("year"),
  startsAt: timestamp("starts_at", { withTimezone: true }),
  renewalAt: timestamp("renewal_at", { withTimezone: true }),
  cancelAt: timestamp("cancel_at", { withTimezone: true }),
  graceUntil: timestamp("grace_until", { withTimezone: true }),
  failedInvoiceId: text("failed_invoice_id"),
  failedPeriodAt: timestamp("failed_period_at", { withTimezone: true }),
  firstTermEndsAt: timestamp("first_term_ends_at", { withTimezone: true }),
}, (t) => [
  check("membership_billing_locale_check", sql`${t.locale} IN ('en','de')`),
  check("membership_billing_contribution_cents_check", sql`
    (${t.billingInterval} = 'year' AND ${t.contributionCents} >= 1000) OR
    (${t.billingInterval} = 'month' AND ${t.contributionCents} BETWEEN 500 AND 99999900 AND ${t.contributionCents} % 100 = 0)
  `),
]);

export const membershipBillingEvents = pgTable("membership_billing_events", {
  key: text("key").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  details: jsonb("details").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const membershipSupportContacts = pgTable("membership_support_contacts", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  requestedAt: timestamp("requested_at", { withTimezone: true }).notNull().defaultNow(),
  contactedAt: timestamp("contacted_at", { withTimezone: true }),
});

export const membershipBillingMail = pgTable("membership_billing_mail", {
  key: text("key").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: text("kind", { enum: ["30", "7", "paid", "failed", "failed-7", "ended-unpaid", "cancelled", "contract", "refund", "cancellation-date", "publishing-notice", "receipt", "card-expiring"] }).notNull(),
  periodAt: timestamp("period_at", { withTimezone: true }).notNull(),
  /** `invoice`: the payment whose invoice is attached, as a renewal reference or a Checkout Session id. */
  payload: jsonb("payload").$type<{ subject: string; text: string; recipient?: string; design?: EmailDesign; invoice?: string }>(),
  sentAt: timestamp("sent_at", { withTimezone: true }),
});

/** Contract emails of deleted accounts. The law asks for them; nothing else of the account is kept. */
export const keptContractEmails = pgTable("kept_contract_emails", {
  key: text("key").primaryKey(),
  kind: text("kind").notNull(),
  recipient: text("recipient").notNull(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  sentAt: timestamp("sent_at", { withTimezone: true }).notNull(),
}, (t) => [index("kept_contract_emails_sent_idx").on(t.sentAt)]);

export const accountEmailChallenges = pgTable("account_email_challenges", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  issuedAt: timestamp("issued_at", { withTimezone: true }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const billingEmailDispatches = pgTable("billing_email_dispatches", {
  key: text("key").primaryKey(),
  state: text("state", { enum: ["sending", "retry", "retry-credits", "retry-quota", "review", "accepted", "failed"] }).notNull(),
  attemptedAt: timestamp("attempted_at", { withTimezone: true }).notNull(),
  retryAt: timestamp("retry_at", { withTimezone: true }),
  providerReference: text("provider_reference"),
});

export const membershipDeclarations = pgTable("membership_declarations", {
  id: text("id").primaryKey(),
  kind: text("kind", { enum: ["cancel", "extraordinary", "withdraw"] }).notNull(),
  name: text("name").notNull(),
  accountUserId: text("account_user_id").references(() => users.id, { onDelete: "set null" }),
  contractRef: text("contract_ref").notNull(),
  email: text("email").notNull(),
  locale: text("locale", { enum: ["en", "de"] }).notNull(),
  desiredDate: text("desired_date"),
  reason: text("reason"),
  submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
  expectedEndAt: timestamp("expected_end_at", { withTimezone: true }),
  effectiveAt: timestamp("effective_at", { withTimezone: true }),
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
}, (t) => [
  check("membership_declarations_kind_check", sql`${t.kind} IN ('cancel','extraordinary','withdraw')`),
  check("membership_declarations_locale_check", sql`${t.locale} IN ('en','de')`),
]);

export const publicationAttempts = pgTable("publication_attempts", {
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  attemptId: uuid("attempt_id").notNull(),
  kind: text("kind", { enum: ["offer", "search"] }).notNull(),
  postId: integer("post_id").notNull(),
}, (table) => [primaryKey({ columns: [table.userId, table.attemptId, table.kind] })]);

export const listingPublicationEntitlements = pgTable("listing_publication_entitlements", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: text("kind", { enum: ["offer", "search"] }).notNull(),
  postId: integer("post_id").notNull(),
  source: text("source", { enum: ["launch", "paid", "grace", "legacy"] }).notNull(),
  paymentId: integer("payment_id").references(() => publishingMemberships.id, { onDelete: "set null" }),
  subscriptionId: text("subscription_id"),
  publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("listing_publication_entitlements_post_idx").on(t.kind, t.postId, t.id.desc()),
  index("listing_publication_entitlements_subscription_idx").on(t.subscriptionId),
  check("listing_publication_entitlements_kind_check", sql`${t.kind} IN ('offer','search')`),
  check("listing_publication_entitlements_source_check", sql`${t.source} IN ('launch','paid','grace','legacy')`),
]);

export const publishingExtractions = pgTable("publishing_extractions", {
  id: serial("id").primaryKey(),
  publisherId: text("publisher_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  fingerprint: text("fingerprint").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  pending: boolean("pending").notNull().default(true),
  draft: jsonb("draft"),
}, (table) => [
  index("idx_publishing_extractions_publisher").on(table.publisherId),
  index("idx_publishing_extractions_expiry").on(table.expiresAt),
]);


export const communityJoiningPayments = pgTable("community_joining_payments", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  checkoutId: text("checkout_id").notNull().unique(),
  approvalAt: timestamp("approval_at", { withTimezone: true }).notNull(),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  paymentIntentId: text("payment_intent_id").unique(),
});

export const membershipScheduledChanges = pgTable("membership_scheduled_changes", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  subscriptionId: text("subscription_id").notNull(),
  scheduleId: text("schedule_id").notNull().unique(),
  priceId: text("price_id").notNull(),
  billingInterval: text("billing_interval", { enum: ["month", "year"] }).notNull(),
  contributionCents: integer("contribution_cents").notNull(),
  effectiveAt: timestamp("effective_at", { withTimezone: true }).notNull(),
});

/** Private HQ safety records. Only explicitly retained records hold lookup digests. */
export const hqMemberSafetyFlags = pgTable("hq_member_safety_flags", {
  id: uuid("id").defaultRandom().primaryKey(),
  memberId: text("member_id").unique().references(() => users.id, { onDelete: "cascade" }),
  telegramDigest: text("telegram_digest"),
  emailDigest: text("email_digest"),
  reason: text("reason", { enum: ["fraud", "serious_safety", "house_rules", "repeated_misconduct", "verification", "other"] }).notNull(),
  context: text("context").notNull().default(""),
  actorId: text("actor_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  retainedAt: timestamp("retained_at", { withTimezone: true }),
}, t => [
  index("hq_safety_telegram").on(t.telegramDigest).where(sql`${t.telegramDigest} IS NOT NULL`),
  index("hq_safety_email").on(t.emailDigest).where(sql`${t.emailDigest} IS NOT NULL`),
  index("hq_safety_expiry_idx").on(t.expiresAt),
  check("hq_safety_reason", sql`${t.reason} IN ('fraud', 'serious_safety', 'house_rules', 'repeated_misconduct', 'verification', 'other')`),
  check("hq_safety_expiry", sql`${t.expiresAt} > ${t.createdAt} AND ${t.expiresAt} <= ${t.createdAt} + interval '24 months'`),
  check("hq_safety_retention", sql`(${t.retainedAt} IS NULL AND ${t.memberId} IS NOT NULL AND ${t.telegramDigest} IS NULL AND ${t.emailDigest} IS NULL) OR
    (${t.retainedAt} IS NOT NULL AND ${t.memberId} IS NULL AND (${t.telegramDigest} IS NOT NULL OR ${t.emailDigest} IS NOT NULL) AND length(trim(${t.context})) > 0)`),
  check("hq_safety_context_length", sql`length(${t.context}) <= 500`),
]);

export const identityProviderAttempts = pgTable("identity_provider_attempts", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  provider: text("provider").notNull(),
  sessionRef: text("session_ref").notNull(),
  status: text("status", { enum: ["pending", "verified", "inconclusive", "expired"] }).notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  supersededAt: timestamp("superseded_at", { withTimezone: true }),
  providerApplicationId: uuid("provider_application_id"),
  hostedStartKey: text("hosted_start_key"),
  evidenceCleanupQueuedAt: timestamp("evidence_cleanup_queued_at", { withTimezone: true }),
  failureReason: text("failure_reason", { enum: ["retryable", "unsupported-document", "consent-declined", "human-review", "cancelled"] }),
  providerObservedAt: timestamp("provider_observed_at", { withTimezone: true }),
  hostedRetries: integer("hosted_retries").notNull().default(0),
  evidenceCleanupCompletedAt: timestamp("evidence_cleanup_completed_at", { withTimezone: true }),
}, t => [
  uniqueIndex("identity_provider_attempts_provider_session_ref_key").on(t.provider, t.sessionRef),
  uniqueIndex("identity_provider_current_attempt").on(t.userId).where(sql`${t.supersededAt} IS NULL`),
  check("identity_provider_attempts_status_check", sql`${t.status} IN ('pending', 'verified', 'inconclusive', 'expired')`),
  check("identity_provider_attempts_hosted_retries_check", sql`${t.hostedRetries} >= 0`),
  check("identity_provider_attempts_check", sql`${t.expiresAt} > ${t.createdAt}`),
]);

/** Protected codes from the name and birth date on a checked ID, to recognise someone we removed (src/lib/identity-code.ts). */
export const identityCodes = pgTable("identity_codes", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  personCode: text("person_code").notNull(),
  firstNameCode: text("first_name_code"),
  lastNameCode: text("last_name_code"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const identityProviderEvents = pgTable("identity_provider_events", {
  attemptId: uuid("attempt_id").notNull().references(() => identityProviderAttempts.id, { onDelete: "cascade" }),
  eventRef: text("event_ref").notNull(),
  status: text("status", { enum: ["pending", "verified", "inconclusive", "expired"] }).notNull(),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [
  primaryKey({ columns: [t.attemptId, t.eventRef] }),
  check("identity_provider_events_status_check", sql`${t.status} IN ('pending', 'verified', 'inconclusive', 'expired')`),
]);


export const identitySandboxRequests = pgTable("identity_sandbox_requests", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  fallbackReason: text("fallback_reason", { enum: ["technical", "unsupported-document"] }),
  fallbackAttemptId: uuid("fallback_attempt_id").references(() => identityProviderAttempts.id, { onDelete: "set null" }),
  manualRequestedAt: timestamp("manual_requested_at", { withTimezone: true }),
});

export const identitySandboxRouting = pgTable("identity_sandbox_routing", {
  id: integer("id").primaryKey(),
  primaryProvider: text("primary_provider", { enum: ["didit-sandbox", "stripe-sandbox"] }).notNull(),
});

/* -------------------------------------------------------- city artwork */

const artworkBytes = customType<{ data: Buffer }>({ dataType: () => "bytea" });

export const cityArtworkJobs = pgTable("city_artwork_jobs", {
  cityKey: text("city_key").primaryKey(),
  name: text("name").notNull(),
  country: text("country").notNull(),
  lat: real("lat").notNull(),
  lng: real("lng").notNull(),
  state: text("state").notNull().default("queued"),
  attempts: integer("attempts").notNull().default(0),
  nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }).notNull().defaultNow(),
  lease: uuid("lease"),
  error: text("error"),
  activeVersion: uuid("active_version").references((): AnyPgColumn => cityArtworkVersions.id),
}, t => [check("city_artwork_jobs_state_check", sql`${t.state} in ('queued', 'running', 'ready', 'failed')`)]);

export const cityArtworkVersions = pgTable("city_artwork_versions", {
  id: uuid("id").primaryKey(),
  cityKey: text("city_key").notNull().references(() => cityArtworkJobs.cityKey),
  artwork: artworkBytes("artwork").notNull(),
  origin: text("origin").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
}, t => [check("city_artwork_versions_origin_check", sql`${t.origin} in ('generated', 'manual')`)]);

export const cityArtworkBudget = pgTable("city_artwork_budget", {
  period: text("period").primaryKey(),
  attempts: integer("attempts").notNull(),
});

export const noticeGlobeDestinationAssignments = pgTable("noticeglobe_destination_assignments", {
  locationKey: text("location_key").primaryKey(),
  destinationKey: text("destination_key").notNull(),
});

export const sharedPostInvitationRequests = pgTable("shared_post_invitation_requests", {
  id: uuid("id").primaryKey(),
  offerId: integer("offer_id").references(() => listings.id, { onDelete: "cascade" }),
  searchId: integer("search_id").references(() => housingRequests.id, { onDelete: "cascade" }),
  ownerId: text("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  firstName: text("first_name").notNull(),
  /** They ask either by email, which they confirm first, or with their Telegram account. */
  email: text("email"),
  requesterId: text("requester_id").references(() => users.id, { onDelete: "cascade" }),
  note: text("note").notNull(),
  tokenDigest: text("token_digest").unique(),
  status: text("status", { enum: ["unverified", "pending", "sending", "sent", "declined"] }).notNull().default("unverified"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [
  check("shared_invite_one_post", sql`num_nonnulls(${t.offerId}, ${t.searchId}) = 1`),
  check("shared_invite_status", sql`${t.status} IN ('unverified', 'pending', 'sending', 'sent', 'declined')`),
  check("shared_invite_one_contact", sql`num_nonnulls(${t.email}, ${t.requesterId}) = 1`),
  uniqueIndex("shared_invite_offer_requester").on(t.offerId, t.requesterId),
  uniqueIndex("shared_invite_search_requester").on(t.searchId, t.requesterId),
  index("shared_invite_requester").on(t.requesterId),
  uniqueIndex("shared_invite_offer_email").on(t.offerId, t.email),
  uniqueIndex("shared_invite_search_email").on(t.searchId, t.email),
  index("shared_invite_owner_status").on(t.ownerId, t.status, t.createdAt),
  index("shared_invite_expiry").on(t.expiresAt),
]);

export const invitationConnectionVisibility = pgTable("invitation_connection_visibility", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
});

export const publishingDrafts = pgTable("publishing_drafts", {
  id: uuid("id").primaryKey(),
  ownerId: text("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: text("kind").$type<"offer" | "search">().notNull(),
  snapshot: jsonb("snapshot").$type<Record<string, unknown>>(),
  version: integer("version").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [
  check("publishing_drafts_kind_check", sql`${t.kind} IN ('offer', 'search')`),
  check("publishing_drafts_snapshot_check", sql`${t.snapshot} IS NULL OR jsonb_typeof(${t.snapshot}) = 'object'`),
  check("publishing_drafts_version_check", sql`${t.version} > 0`),
  index("publishing_drafts_owner_active_idx").on(t.ownerId, t.updatedAt.desc()).where(sql`${t.snapshot} IS NOT NULL`),
]);
