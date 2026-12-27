import { z } from "zod";
import { getSql } from "@/db";
import { requireHqWrite } from "@/lib/hq-session";

export async function POST(request: Request) {
  let admin: Awaited<ReturnType<typeof requireHqWrite>>;
  try {
    admin = await requireHqWrite(true);
  } catch {
    return new Response(null, { status: 403 });
  }
  const reason = z.string().trim().min(1).max(500);
  const input = z.discriminatedUnion("action", [
    z.object({ action: z.enum(["hide", "restore"]), id: z.coerce.number().int().positive(), reason }),
    z.object({ action: z.literal("stay-counts"), arrangement: z.uuid(), reason }),
  ]).safeParse(Object.fromEntries(await request.formData()));
  if (!input.success) return new Response("Give a reason for the moderation action.", { status: 400 });
  const data = input.data;
  if (data.action === "stay-counts") {
    const counted = await getSql().begin(async tx => {
      const rows = await tx`UPDATE stays SET hq_confirmed_at=now() WHERE arrangement_id=${data.arrangement} AND denied RETURNING id`;
      if (rows.length) await tx`INSERT INTO hq_audit (actor_id,action,target,reason) VALUES (${admin.id},'stay-counts',${data.arrangement},${data.reason})`;
      return rows.length > 0;
    });
    return counted ? new Response(null, { status: 303, headers: { Location: `/admin/operations?tab=experiences&arrangement=${data.arrangement}` } }) : new Response(null, { status: 409 });
  }
  const { id, action, reason: why } = data;
  const changed = await getSql().begin(async tx => {
    const rows = await tx`
      UPDATE reviews SET hidden_at=CASE WHEN ${action}='hide' THEN now() ELSE NULL END
      WHERE id=${id} AND arrangement_id IS NOT NULL AND ((hidden_at IS NULL)=(${action}='hide'))
      RETURNING id
    `;
    if (!rows.length) return false;
    await tx`INSERT INTO hq_audit (actor_id,action,target,reason) VALUES (${admin.id},${`experience-${action}`},${String(id)},${why})`;
    return true;
  });
  return changed ? new Response(null, { status: 303, headers: { Location: "/admin/operations?tab=experiences" } }) : new Response(null, { status: 409 });
}
