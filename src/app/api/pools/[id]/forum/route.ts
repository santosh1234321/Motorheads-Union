import { one, newId, run } from "@/lib/db";
import { simulatedForumReply } from "@/lib/demo";
import { forum } from "@/lib/service";

// The pool's group chat. Anyone can read it; only members can post.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return Response.json(forum((await params).id));
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { member_id, body } = await req.json();
  const text = String(body ?? "").trim().slice(0, 1000);
  if (!text) return Response.json({ error: "Message is empty" }, { status: 400 });
  const m = one<{ pool_id: string }>("SELECT pool_id FROM members WHERE id = ?", member_id);
  if (!m || m.pool_id !== id) return Response.json({ error: "Join the pool to post in its group chat" }, { status: 403 });
  run("INSERT INTO forum_posts (id, pool_id, member_id, kind, body) VALUES (?,?,?,'post',?)", newId("f"), id, member_id, text);
  if (process.env.MHU_SIMULATE !== "0") simulatedForumReply(id, member_id, text);
  return Response.json({ ok: true });
}
