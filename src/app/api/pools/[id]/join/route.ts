import { newId, one, run } from "@/lib/db";
import { seedQuotesFor } from "@/lib/demo";
import { systemPost } from "@/lib/service";

const LABEL: Record<string, string> = { exploring: "just exploring", serious: "serious", ready: "ready to book" };

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { name, token_paid = true, finance_ready = false, intent = "serious", user_key = null, trade_in = false } = await req.json();
  const it = intent in LABEL ? intent : "serious";
  if (!name) return Response.json({ error: "name is required" }, { status: 400 });
  const pool = one<{ min_size: number; status: string }>("SELECT min_size, status FROM pools WHERE id = ?", id);
  if (!pool) return Response.json({ error: "Pool not found" }, { status: 404 });
  if (pool.status === "closed") return Response.json({ error: "Pool is closed" }, { status: 409 });
  const memberId = newId("m");
  const who = String(name).slice(0, 40);
  run("INSERT INTO members (id, pool_id, name, token_paid, finance_ready, intent, user_key, trade_in) VALUES (?,?,?,?,?,?,?,?)", memberId, id, who, token_paid ? 1 : 0, finance_ready ? 1 : 0, it, user_key ? String(user_key).slice(0, 64) : null, trade_in ? 1 : 0);
  systemPost(id, `${who} joined (${LABEL[it]}).`);
  const { n } = one<{ n: number }>("SELECT COUNT(*) AS n FROM members WHERE pool_id = ?", id)!;
  // Reaching the minimum size lets dealers quote; the pool stays open so it can keep growing past its preferred size.
  const unlocked = pool.status === "forming" && n >= pool.min_size;
  if (unlocked) {
    run("UPDATE pools SET status = 'bidding' WHERE id = ?", id);
    if (process.env.MHU_SIMULATE !== "0") seedQuotesFor(id); // demo: dealers answer instantly
    systemPost(id, `Pool reached ${pool.min_size} buyers. Dealers have sent their first quotes.`);
  }
  return Response.json({ member_id: memberId, members: n, unlocked });
}
