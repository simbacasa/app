import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { hashHqPassword, hqDatabase, hqTestOrigin } from "../src/lib/hq-policy.mjs";

const [mode, inputEmail, role = "owner"] = process.argv.slice(2);
const email = inputEmail?.trim().toLowerCase();
if (!hqTestOrigin() || !["create", "reset"].includes(mode) || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    || !["owner", "reviewer"].includes(role) || process.stdin.isTTY) {
  console.error("Use create or reset with an email and a private password on standard input. HQ requires the isolated test configuration.");
  process.exit(1);
}

process.stdin.setEncoding("utf8");
let password = "";
for await (const chunk of process.stdin) {
  password += chunk;
  if (password.length > 258) break;
}
password = password.replace(/\r?\n$/, "");
if (password.length < 16 || password.length > 256) {
  console.error("Choose a password between 16 and 256 characters.");
  process.exit(1);
}
const sql = postgres(process.env.DATABASE_URL, { max: 1, prepare: false });
try {
  const [db] = await sql`SELECT current_database() as name`;
  if (db?.name !== hqDatabase) throw new Error("Wrong database.");
  const hash = await hashHqPassword(password);
  password = "";
  await sql.begin(async (tx) => {
    let actor;
    if (mode === "create") {
      const id = `hq_${randomUUID()}`;
      // Synthetic actor row preserves existing foreign keys for review decisions.
      // It has no Telegram identity, ordinary login credentials or admin flag.
      await tx`INSERT INTO users (id, email, name, member_status) VALUES (${id}, ${id + "@example.invalid"}, ${email}, 'pending')`;
      await tx`INSERT INTO hq_accounts (user_id,email,password_hash,role) VALUES (${id},${email},${hash},${role})`;
      actor = id;
    } else {
      const [account] = await tx`UPDATE hq_accounts SET password_hash=${hash} WHERE email=${email} RETURNING user_id`;
      if (!account) throw new Error("No matching account.");
      actor = account.user_id;
      await tx`DELETE FROM hq_sessions WHERE user_id=${actor}`;
    }
    await tx`INSERT INTO hq_audit (actor_id, action) VALUES (${actor}, ${mode === "create" ? "operator-provisioned" : "operator-password-reset"})`;
  });
  console.log(mode === "create" ? "HQ test account created." : "Password reset. Existing HQ sessions were revoked.");
} catch {
  console.error("Couldn’t update the HQ account. Check the isolated database, migration and whether the email already exists.");
  process.exitCode = 1;
} finally {
  await sql.end();
}
