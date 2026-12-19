import { one, run } from "@/lib/db";
import { systemPost } from "@/lib/service";

const LABEL = { exploring: "Just exploring", serious: "Serious", ready: "Ready to book" } as const;

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { member_id, intent } = await req.json();
  if (!(intent in LABEL)) return Response.json({ error: "Bad intent" }, { status: 400 });
  const m = one<{ pool_id: string; name: string; intent: string }>("SELECT pool_id, name, intent FROM members WHERE id = ?", member_id);
  if (!m || m.pool_id !== id) return Response.json({ error: "Not a member of this pool" }, { status: 403 });
  if (m.intent !== intent) {
    run("UPDATE members SET intent = ? WHERE id = ?", intent, member_id);
    systemPost(id, `${m.name} is now ${LABEL[intent as keyof typeof LABEL].toLowerCase()}.`);
  }
  return Response.json({ ok: true });
}
