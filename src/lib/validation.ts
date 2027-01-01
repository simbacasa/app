import { PROFILE_ANSWER_LIMIT_MESSAGE, PROFILE_ANSWER_MAX, profileTextLength } from "./profile-text";
import { DISPLAY_NAME_LIMIT_MESSAGE, DISPLAY_NAME_MAX, displayNameLength, isReservedName, RESERVED_NAME_MESSAGE } from "./display-name";
import { validFlexibleDuration } from "./flexible-search";
import { supportedCurrencies } from "./currency";
import { OFFER_TITLE_TOO_LONG, offerTitleExceedsLimit } from "./offer-title";
import { stickerColours } from "./profile-sticker";
import { reportCategoriesByKind } from "./report-categories";
import { CONTACT_DETAILS_IN_POST, mentionsContactDetails } from "./contact-details";
import { redactAddressLabelsAndCoordinates } from "./property-address";
import { periodsOverlap } from "./availability";
import { lionAvatarIds, type ProfilePortraitChange } from "./lion-avatars";
import { matchNotificationModes, matchNotificationSelections } from "./match-notification-preference";
import { HOME_CAPACITY_REQUIRED } from "./listing-rules";
import { MANDATORY_COST_AMOUNT_REQUIRED, mandatoryCostDetails, NO_MANDATORY_COSTS, readUtilityStatus, utilityStatuses } from "./utilities";
import { mergeBlocks } from "./blocks";
import { homeAmenitySchema, propertyDetailsSchema, retainedHomeFeatures } from "./property-details";
/**
 * Input validation. Every write path parses through these — never trust a form.
 */
import { z } from "zod";
import { toDayNumber, todayInBerlin } from "./dates";
import { areasFor, normaliseNeighbourhoods } from "./areas";
import { profilePromptKeys } from "./profile-prompts";
import { APPLICATION_MOTIVATION_MAX } from "./application-profile";
import { normaliseApplicationSocialLink, APPLICATION_SOCIAL_LINK_ERROR } from "./social-link";
import { REQUEST_NOTE_MAX } from "./request-rules";

// All amounts use hundredths of the stored currency and PostgreSQL integer columns.
const maxStoredMoney = 2_147_483_647;
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use the date picker")
  .refine((s) => { try { toDayNumber(s); return true; } catch { return false; } }, "Not a real date");

/** A photo uploaded through /api/photos/upload-url with purpose "avatar". */
const avatarKey = z.string().regex(/^avatars\/[0-9a-f-]{36}\.(jpg|png|webp)$/, "Upload the photo again");

const avatarId = z.enum(lionAvatarIds).optional();

function validPortraitChange({ avatarKey, avatarId }: ProfilePortraitChange) {
  return avatarId === undefined || avatarKey === undefined;
}

const stickerColoursKeys = Object.keys(stickerColours) as (keyof typeof stickerColours)[];

/** The editable part of a profile. The Telegram @username comes from Telegram. */
export const profileSchema = z.object({
  profileSticker: z.object({ colour: z.enum(stickerColoursKeys), pattern: z.literal("plain").default("plain") }).optional(),
  name: z.string().trim().optional(),
  bio: z.string().trim().optional(),
  /** Omitted: keep the current photo. Null: remove it. */
  avatarKey: avatarKey.nullable().optional(),
  avatarId,
  /** Omitted: keep the current link. Empty: remove it. Checked by normaliseSocialLink(). */
  socialUrl: z.string().max(300).nullable().optional(),
  profileAnswers: z.partialRecord(z.enum(profilePromptKeys), z.string().trim()).optional(),
}).refine(({ avatarId, avatarKey }) => avatarId === undefined || avatarKey === undefined,
  "Choose either a photo or an available lion avatar.");

/** Private introduction collected before House Rules. */
export const joinSchema = z.object({
  code: z.string().trim().min(1).max(64).nullable(),
  name: z.string().trim().min(1, "Enter the name you’d like us to use.")
    .refine(name => displayNameLength(name) <= DISPLAY_NAME_MAX, DISPLAY_NAME_LIMIT_MESSAGE)
    .refine(name => !isReservedName(name), RESERVED_NAME_MESSAGE),
  application: z.object({
    motivation: z.string().trim().min(1, "Tell us a little about what brought you here.").max(APPLICATION_MOTIVATION_MAX),
    socialUrl: z.string().trim().min(1, "Add a link or choose to continue without one.").max(200)
      .refine((value) => !("error" in normaliseApplicationSocialLink(value)), APPLICATION_SOCIAL_LINK_ERROR).nullable(),
  }),
  profileAnswer: z.object({
    prompt: z.enum(profilePromptKeys),
    answer: z.string().trim().min(1).refine(answer => profileTextLength(answer) <= PROFILE_ANSWER_MAX, PROFILE_ANSWER_LIMIT_MESSAGE),
  }).optional(),
  avatarKey: avatarKey.nullable().optional(),
  avatarId,
}).refine(validPortraitChange, "Choose either a photo or an available lion avatar.");

export const availabilityBlockSchema = z
  .object({ start: isoDate, end: isoDate })
  .refine((b) => toDayNumber(b.end) > toDayNumber(b.start), {
    message: "The end date must be after the start date",
    path: ["end"],
  });

export function listingSchemaForEdit(previousTitle?: string) {
  return z
    .object({
      title: z.string().trim().min(4, "Give it a title")
        .refine(title => !offerTitleExceedsLimit(title, previousTitle), OFFER_TITLE_TOO_LONG)
        .transform(title => title === previousTitle ? title : redactAddressLabelsAndCoordinates(title)),
      description: z.string().trim().max(4000, "Keep the description under 4000 characters").transform(redactAddressLabelsAndCoordinates).optional(),
      /** Shown to everyone, members or not. */
      summary: z.string().trim().max(160, "Keep the short description under 160 characters").transform(redactAddressLabelsAndCoordinates).optional(),
      swapDestination: z.string().trim().min(1, "Enter a swap destination").max(300, "Keep the swap destinations under 300 characters").transform(redactAddressLabelsAndCoordinates).nullable().optional(),
      swapOnly: z.boolean().default(false),
      publicLocation: z.object({
        city: z.string().trim().min(1).max(100),
        country: z.string().regex(/^[A-Z]{2}$/),
        providerId: z.string().regex(/^(osm:[A-Z]:[0-9]+|[0-9a-f]{20,400})$/i).optional(),
        neighbourhood: z.string().trim().min(1).max(100).nullable(),
        streetArea: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).nullable().optional(),
      }, { error: "Choose your city from the suggestions." }),

      currency: z.string().refine(code => supportedCurrencies.includes(code), "Choose a supported currency.").optional(),
      // Any combination; at least one is required (checked below).
      fixedStayCents: z.number().int().min(0).max(maxStoredMoney).nullable().optional(),
      priceNightCents: z.number().int().min(0).max(maxStoredMoney).nullable(),
      priceWeekCents: z.number().int().min(0).max(maxStoredMoney).nullable(),
      priceMonthCents: z.number().int().min(0).max(maxStoredMoney).nullable(),

      roomType: z.enum(["whole_flat", "shared"]),
      flatmateCount: z.number().int().min(0).max(20).nullable(),
      maxGuests: z.number({ error: HOME_CAPACITY_REQUIRED }).int().min(1, HOME_CAPACITY_REQUIRED).max(20),

      flintaOnly: z.boolean(),
      propertyDetails: propertyDetailsSchema.transform(details => ({
        ...details,
        floor: details.floor ? redactAddressLabelsAndCoordinates(details.floor) : null,
        sharedLiving: details.sharedLiving ? redactAddressLabelsAndCoordinates(details.sharedLiving) : null,
      })).nullable().optional(),
      utilitiesIncluded: z.boolean().nullable().optional(),
      utilityStatus: z.enum(utilityStatuses).nullable().optional(),
      hasAdditionalMandatoryCosts: z.boolean().optional(),
      mandatoryCosts: z.string().trim().max(500).transform(redactAddressLabelsAndCoordinates).nullable().optional(),
      oneTimeMandatoryCostCents: z.number().int().positive().max(maxStoredMoney).nullable().optional(),
      recurringMandatoryCost: z.object({
        cents: z.number().int().positive().max(maxStoredMoney),
        period: z.enum(["night", "week", "month"]),
      }).nullable().optional(),
      depositCents: z.number().int().min(0).max(maxStoredMoney),
      anmeldung: z.boolean().default(false),
      petsAllowed: z.boolean().default(false),

      minNights: z.number().int().min(1).max(2147483647).nullable(),
      maxNights: z.number().int().min(1).max(2147483647).nullable(),

      blocks: z.array(availabilityBlockSchema),
      openEndedStart: isoDate.nullable().optional(),
      flexibleDays: z.array(isoDate).max(366),
      photoKeys: z.array(z.string()),
      allowPublicSharing: z.boolean().optional(),
    })
    .refine((listing) => ![
      listing.title, listing.description, listing.summary, listing.swapDestination, listing.mandatoryCosts,
      listing.propertyDetails?.floor, listing.propertyDetails?.sharedLiving,
    ].some(mentionsContactDetails), { message: CONTACT_DETAILS_IN_POST, path: ["description"] })
    .refine((listing) => listing.hasAdditionalMandatoryCosts !== true || Boolean(mandatoryCostDetails(listing.mandatoryCosts)), {
      message: "Say what the additional mandatory costs are for.",
      path: ["mandatoryCosts"],
    })
    .refine((listing) => listing.hasAdditionalMandatoryCosts !== true || Boolean(listing.recurringMandatoryCost || listing.oneTimeMandatoryCostCents), {
      message: MANDATORY_COST_AMOUNT_REQUIRED,
      path: ["recurringMandatoryCost"],
    })
    .refine((listing) => !listing.swapOnly || Boolean(listing.swapDestination), {
      message: "Enter a city or area where you'd like to stay.", path: ["swapDestination"],
    })
    .transform(({ hasAdditionalMandatoryCosts, ...listing }) => listing.swapOnly ? {
      // Nothing is paid for a swap, whatever the form still held.
      ...listing, fixedStayCents: null, priceNightCents: null, priceWeekCents: null, priceMonthCents: null, depositCents: 0,
      utilitiesIncluded: null, utilityStatus: null, mandatoryCosts: null, oneTimeMandatoryCostCents: null, recurringMandatoryCost: null,
    } : {
      ...listing,
      oneTimeMandatoryCostCents: hasAdditionalMandatoryCosts === false ? null : listing.oneTimeMandatoryCostCents,
      recurringMandatoryCost: hasAdditionalMandatoryCosts === false ? null : listing.recurringMandatoryCost,
      mandatoryCosts: hasAdditionalMandatoryCosts === false
        ? readUtilityStatus(listing.utilityStatus, listing.utilitiesIncluded) === null ? null : NO_MANDATORY_COSTS
        : listing.mandatoryCosts,
    })
    .refine((listing) => (readUtilityStatus(listing.utilityStatus, listing.utilitiesIncluded) !== null) === Boolean(listing.mandatoryCosts), {
      message: "Confirm whether utilities are included and describe any mandatory costs.",
      path: ["mandatoryCosts"],
    })
    .refine(l => (!l.recurringMandatoryCost && !l.oneTimeMandatoryCostCents) || Boolean(mandatoryCostDetails(l.mandatoryCosts)), {
      message: "Describe the mandatory costs outside rent.",
      path: ["mandatoryCosts"],
    })
    .refine((l) => l.roomType === "shared" || l.flatmateCount === null, {
      message: "Only rooms in shared homes can include the number of people sharing",
      path: ["flatmateCount"],
    })
    .refine(l => l.openEndedStart ? !l.blocks.length && l.fixedStayCents == null && l.maxNights === null : l.blocks.length > 0, {
      message: "Add availability dates, or choose an open-ended start with a recurring rental rate.",
      path: ["blocks"],
    })
    .refine((l) => !periodsOverlap(l.blocks), {
      message: "Availability periods can’t overlap.",
      path: ["blocks"],
    })
    .refine((l) => l.minNights === null || l.maxNights === null || l.minNights <= l.maxNights, {
      message: "The shortest stay can't be longer than the longest",
      path: ["maxNights"],
    })
    .refine(
      (l) => l.swapOnly || l.fixedStayCents != null || l.priceNightCents !== null || l.priceWeekCents !== null || l.priceMonthCents !== null,
      { message: "Give a price for at least one period", path: ["priceNightCents"] },
    )
    .refine((listing) => listing.fixedStayCents == null || (
      listing.priceNightCents === null && listing.priceWeekCents === null && listing.priceMonthCents === null &&
      mergeBlocks(listing.blocks.map(({ start, end }) => ({ startDay: toDayNumber(start), endDay: toDayNumber(end) }))).length === 1
    ), { message: "A fixed total applies to one continuous period. Choose nightly, weekly or monthly rent for separate periods.", path: ["fixedStayCents"] }
    );

}

export const listingSchema = listingSchemaForEdit();

export type ListingInput = z.infer<typeof listingSchema>;

export const searchSchema = z.object({
  checkIn: isoDate,
  checkOut: isoDate,
  guests: z.coerce.number().int().min(1).max(20).nullable().default(null),
  maxPrice: z.coerce.number().min(0).nullable().default(null),
  /** What maxPrice is per. Old links without it meant per night. */
  budgetUnit: z.enum(["night", "week", "month"]).nullable().default(null),
  roomType: z.enum(["whole_flat", "shared"]).nullable().default(null),
  flintaOnly: z.coerce.boolean().default(false),
  anmeldung: z.coerce.boolean().default(false),
  pets: z.coerce.boolean().default(false),
  bbox: z.string().nullable().default(null),
}).refine((s) => toDayNumber(s.checkOut) > toDayNumber(s.checkIn), {
  message: "Check-out must be after check-in",
  path: ["checkOut"],
});

export const flexibleDurationSchema = z.object({
  unit: z.enum(["night", "week", "month"]),
  desired: z.number().int().positive(),
  minimum: z.number().int().positive().nullable(),
  maximum: z.number().int().positive().nullable(),
});

export const requestSchema = z
  .object({
    checkIn: isoDate,
    checkOut: isoDate.nullable(),
    openEndedMinimumNights: z.number().int().positive().max(2147483647).nullable().optional(),
    requestedPeriods: z.array(availabilityBlockSchema).min(1).max(24).optional(),
    datesFlexible: z.boolean(),
    flexibleDuration: flexibleDurationSchema.nullable().optional(),
    city: z.string().trim().min(1, "Which city?").max(100),
    country: z.string().regex(/^[A-Z]{2}$/, "Pick the city from the suggestions"),
    cityLat: z.number().min(-90).max(90),
    cityLng: z.number().min(-180).max(180),
    areas: z.array(z.string().max(60)).max(30),
    note: z.string().trim().max(REQUEST_NOTE_MAX).nullable().transform((n) => n ? redactAddressLabelsAndCoordinates(n) : null),
    roomType: z.enum(["whole_flat", "shared", "either"]),
    guests: z.number().int().min(1, "At least one").max(20),
    withChildren: z.boolean(),
    withPets: z.boolean(),
    currency: z.string().refine(code => supportedCurrencies.includes(code), "Choose a supported currency.").optional(),
    maxBudgetCents: z.number().int().min(0).max(maxStoredMoney).nullable(),
    allowPublicSharing: z.boolean().optional(),
    matchNotificationMode: z.enum(matchNotificationModes).optional(),
    matchNotificationTransport: z.enum(matchNotificationSelections).nullable().optional(),
    budgetPeriod: z.enum(["night", "week", "month", "total"]),
    needsAnmeldung: z.boolean(),
    preferredAmenities: z.array(homeAmenitySchema).max(retainedHomeFeatures.length).optional(),
    flintaOnly: z.boolean(),
    // LOCAL DRAFT: one of their own published places, offered as a swap.
    swapListingId: z.number().int().positive().nullable().default(null),
  })
  .refine((r) => !mentionsContactDetails(r.note), { message: CONTACT_DETAILS_IN_POST, path: ["note"] })
  .refine((r) => r.checkOut === null ? !r.requestedPeriods && !r.flexibleDuration && (r.maxBudgetCents === null || r.budgetPeriod !== "total") : r.checkOut > r.checkIn && r.openEndedMinimumNights == null, {
    message: "The move-out date must be after the move-in date",
    path: ["checkOut"],
  })
  .refine((r) => !r.flexibleDuration || (!r.requestedPeriods && (() => {
    try {
      return validFlexibleDuration(r.flexibleDuration, {
        startDay: Math.max(toDayNumber(r.checkIn), todayInBerlin()), endDay: toDayNumber(r.checkOut!),
      });
    } catch { return false; }
  })()), {
    message: "Choose a window that fits your desired stay and check the minimum and maximum durations.",
    path: ["flexibleDuration"],
  })
  .refine((r) => !r.requestedPeriods || !periodsOverlap(r.requestedPeriods), {
    message: "Requested periods can’t overlap.",
    path: ["requestedPeriods"],
  })
  .refine((r) => r.budgetPeriod !== "total" || r.maxBudgetCents === null ||
    !r.requestedPeriods || mergeBlocks(r.requestedPeriods.map(({ start, end }) => ({
      startDay: toDayNumber(start), endDay: toDayNumber(end),
    }))).length === 1, {
    message: "A total budget applies to one continuous period. Choose a recurring budget for separate periods.",
    path: ["budgetPeriod"],
  })
  .transform(request => ({
    ...request, areas: normaliseNeighbourhoods(request.areas, areasFor(request.city, request.country)),
  }));

export type RequestInput = z.infer<typeof requestSchema>;

const reportFields = {
  listingId: z.number().int().positive().max(2_147_483_647),
  details: z.string().trim().max(1000).default(""),
};

const categorisedReport = z.discriminatedUnion("kind", [
  z.object({ ...reportFields, kind: z.literal("offer"), category: z.enum(reportCategoriesByKind.offer) }),
  z.object({ ...reportFields, kind: z.literal("search"), category: z.enum(reportCategoriesByKind.search) }),
]).refine(report => report.category !== "other" || Boolean(report.details), { path: ["details"] });

// An open tab from before the rollout can still submit its written offer report.
export const reportSchema = z.union([
  categorisedReport,
  z.object({
    kind: z.undefined().optional(),
    listingId: reportFields.listingId,
    reason: z.string().trim().min(10).max(1000),
  }).transform(({ listingId, reason }) => ({ kind: "offer" as const, listingId, category: "other" as const, details: reason })),
]);
