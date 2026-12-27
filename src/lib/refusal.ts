/**
 * Something we tell the person, such as a limit or a missing step. Not a fault,
 * so it isn't reported (src/lib/report-error.ts).
 */
export class Refusal extends Error {}
