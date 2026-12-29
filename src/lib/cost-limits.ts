/**
 * How often the services we pay per use may run. Boris agreed these numbers on 27 December 2026
 * (docs/DECISIONS.md). This is the only place to change one. Days are calendar days in Berlin.
 */
export const costLimits = {
  /** Didit and Stripe together, each new try counted. After that our own team checks the person. */
  identityChecksPerPerson: 3,
  /** For the whole site. `stripe` is the part of the total that may go through Stripe. */
  identityChecksPerDay: { total: 100, stripe: 30 },
  /** More people join after launch, from the first to the last day named here. Launch is 11 January for now, the extra days cover a small delay. */
  launchWeek: { from: "2027-01-11", to: "2027-01-21", total: 300, stripe: 50 },
  /** Texts Claude reads to fill in a post, for each member. */
  aiFillsPerMemberPerDay: 20,
  /** For the whole site. Leaves part of the monthly Claude budget to the address check. `launch` is the month people join. */
  aiFillsPerMonth: { usual: 800, launch: { month: "2027-01", total: 1600 } },
};
