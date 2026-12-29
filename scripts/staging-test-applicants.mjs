/**
 * Invented applicants for the staging test sign-in (src/lib/dev-sign-in.ts), one per step that
 * no other test account shows. Runs with every staging build (scripts/migrate-staging-hq.mjs).
 * Only adds people who are missing, so whatever a tester did with one stays until they're deleted.
 * It writes straight to the database: no alerts, messages or group posts. None of them has a
 * Telegram account, and their addresses end in .invalid, which can never receive mail.
 */
const INVITER = "u_cleo";
const LITTLE_THING = { littleThing: { prompt: "littleJoy", answer: "Someone else has already made the coffee." } };

const APPLICANTS = [
  // Stopped halfway through the application
  { id: "u_hana", name: "Hana", invited: true, idCheck: "none", accepted: false,
    profile: { motivation: "", socialUrl: null,
      draft: { step: 2, motivation: "I love homes where the kitchen is never empty.", answers: {}, email: "", socialUrl: "" } } },
  // Finished it, but the team couldn't accept the ID photos
  { id: "u_ivo", name: "Ivo", invited: true, idCheck: "rejected", accepted: true,
    profile: { motivation: "I'd like to host people the way friends once hosted me.", socialUrl: null, ...LITTLE_THING } },
  // Signed in without an invitation
  { id: "u_juno", name: "Juno", invited: false, idCheck: "none", accepted: false, profile: null },
];

export async function addStagingTestApplicants(sql) {
  let added = 0;
  await sql.begin(async tx => {
    const [inviter] = await tx`select id from users where id = ${INVITER}`;
    for (const person of APPLICANTS) {
      if (person.invited && !inviter) continue;
      const now = new Date();
      const rows = await tx`insert into users ${tx({
        id: person.id, name: person.name, email: `${person.id}@users.telegram.invalid`,
        member_status: "pending", id_check_status: person.idCheck,
        invited_by_id: person.invited ? INVITER : null,
        community_entry_source: person.invited ? "invitation" : null,
        application_profile: person.profile && tx.json(person.profile),
        onboarding_profile_at: person.accepted ? now : null,
        house_rules_accepted_at: person.accepted ? now : null,
        join_requested_at: person.accepted ? now : null,
        id_checked_at: person.idCheck === "rejected" ? now : null,
      })} on conflict do nothing returning id`;
      added += rows.length;
    }
  });
  return added;
}
