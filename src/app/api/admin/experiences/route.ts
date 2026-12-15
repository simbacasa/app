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
  const input = z.object({
    id: z.coerce.number().int().positive(),
    action: z.enum(["hide", "restore"]),
    reason: z.string().trim().min(1).max(500),
  }).safeParse(Object.fromEntries(await request.formData()));
  if (!input.success) return new Response("Give a reason for the moderation action.", { status: 400 });
  const { id, action, reason } = input.data;
  const changed = await getSql().begin(async tx => {
    const rows = await tx`
      UPDATE reviews SET hidden_at=CASE WHEN ${action}='hide' THEN now() ELSE NULL END
      WHERE id=${id} AND arrangement_id IS NOT NULL AND ((hidden_at IS NULL)=(${action}='hide'))
      RETURNING id
    `;
    if (!rows.length) return false;
    await tx`INSERT INTO hq_audit (actor_id,action,target,reason) VALUES (${admin.id},${`experience-${action}`},${String(id)},${reason})`;
    return true;
  });
  return changed ? new Response(null, { status: 303, headers: { Location: "/admin/operations?tab=experiences" } }) : new Response(null, { status: 409 });
}
