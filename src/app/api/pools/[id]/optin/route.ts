import { run } from "@/lib/db";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { member_id, quote_id } = await req.json();
  const r = run("UPDATE members SET opted_quote_id = ? WHERE id = ? AND pool_id = ?", quote_id ?? null, member_id, id);
  return r.changes ? Response.json({ ok: true }) : Response.json({ error: "Member not in this pool" }, { status: 404 });
}
