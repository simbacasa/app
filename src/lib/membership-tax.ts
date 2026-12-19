import type Stripe from "stripe";
import type { MembershipLocale } from "./membership-contract";

export const GERMAN_STANDARD_VAT_BASIS_POINTS = 1900;

export function membershipTaxMode(env = process.env): "stripe-tax" | "off" {
  const mode = env.STRIPE_MEMBERSHIP_TAX_MODE ?? "stripe-tax";
  if (mode === "stripe-tax" || mode === "off") return mode;
  throw new Error("Unsupported membership tax mode");
}

export function joiningTaxMode(env = process.env): ReturnType<typeof membershipTaxMode> {
  const mode = env.STRIPE_COMMUNITY_JOINING_TAX_MODE ?? "stripe-tax";
  if (mode === "stripe-tax" || mode === "off") return mode;
  throw new Error("Unsupported joining tax mode");
}

/**
 * Stripe registrations and customer location determine the actual result.
 * An approved activation date labels a separately configured sandbox scenario.
 */
export function membershipTaxPhase(now = new Date(), env: Record<string, string | undefined> = process.env): "german-launch" | "destination-test" {
  if (!env.STRIPE_MEMBERSHIP_DESTINATION_APPROVAL || !env.STRIPE_MEMBERSHIP_DESTINATION_FROM
    || !/^(sk|rk)_test_/.test(env.STRIPE_SECRET_KEY ?? "")) return "german-launch";
  const effective = Date.parse(env.STRIPE_MEMBERSHIP_DESTINATION_FROM);
  return Number.isFinite(effective) && effective <= now.getTime() ? "destination-test" : "german-launch";
}

function grossTaxNote(locale: MembershipLocale): string {
  return locale === "de" ? "Alle Preise inkl. MwSt." : "All prices include VAT.";
}

export function membershipTaxNote(locale: MembershipLocale): string | null {
  return membershipTaxMode() === "off" ? null : grossTaxNote(locale);
}

export function joiningTaxNote(locale: MembershipLocale): string | null {
  return joiningTaxMode() === "off" ? null : grossTaxNote(locale);
}

export function membershipCheckoutTax(mode: ReturnType<typeof membershipTaxMode>): Pick<Stripe.Checkout.SessionCreateParams, "automatic_tax" | "tax_id_collection" | "billing_address_collection"> {
  return mode === "stripe-tax" ? { automatic_tax: { enabled: true }, billing_address_collection: "required", tax_id_collection: { enabled: true } } : {};
}
