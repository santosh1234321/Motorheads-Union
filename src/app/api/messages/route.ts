import { newId, one, run } from "@/lib/db";
import { dealerAutoReply } from "@/lib/demo";
import { buyerUnread, dealer, dealerSells, thread } from "@/lib/service";

// GET  ?pool_id&dealer_id&member_id&as=buyer|dealer  -> the conversation (marks the other side's messages read)
// GET  ?pool_id&member_id                            -> unread dealer replies per dealer, for badges
// POST { pool_id, dealer_id, member_id, sender, kind, body, meta } -> send
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const pool = q.get("pool_id"), dealerId = q.get("dealer_id"), member = q.get("member_id");
  if (!pool || !member) return Response.json({ error: "pool_id and member_id are required" }, { status: 400 });
  if (!dealerId) return Response.json(buyerUnread(pool, member));
  const as = q.get("as") === "dealer" ? "dealer" : "buyer";
  run(`UPDATE messages SET ${as === "dealer" ? "read_by_dealer" : "read_by_buyer"} = 1 WHERE pool_id = ? AND dealer_id = ? AND member_id = ? AND sender != ?`, pool, dealerId, member, as);
  return Response.json(thread(pool, dealerId, member));
}

export async function POST(req: Request) {
  const { pool_id, dealer_id, member_id, sender, kind = "message", body, meta = null } = await req.json();
  if (!["buyer", "dealer"].includes(sender) || !["message", "callback", "test_drive"].includes(kind)) return Response.json({ error: "Bad sender or kind" }, { status: 400 });
  const text = String(body ?? "").trim().slice(0, 2000);
  if (!text) return Response.json({ error: "Message is empty" }, { status: 400 });
  const member = one<{ pool_id: string }>("SELECT pool_id FROM members WHERE id = ?", member_id);
  if (!member || member.pool_id !== pool_id) return Response.json({ error: "Only pool members can message dealers" }, { status: 403 });
  const d = dealer(dealer_id);
  const p = one<{ vehicle_id: string; city_id: string }>("SELECT vehicle_id, city_id FROM pools WHERE id = ?", pool_id);
  const v = p && one<{ type: "car" | "bike"; brand: string; model: string }>("SELECT type, brand, model FROM vehicles WHERE id = ?", p.vehicle_id);
  // Buyers can reach any dealer authorised to sell this vehicle in their city, not just ones who quoted.
  if (!d || !p || !v || !dealerSells(d, v, p.city_id)) return Response.json({ error: "That dealer doesn't sell this vehicle here" }, { status: 403 });
  const id = newId("msg");
  run(
    "INSERT INTO messages (id, pool_id, dealer_id, member_id, sender, kind, body, meta, read_by_dealer, read_by_buyer) VALUES (?,?,?,?,?,?,?,?,?,?)",
    id, pool_id, dealer_id, member_id, sender, kind, text, meta ? JSON.stringify(meta) : null, sender === "dealer" ? 1 : 0, sender === "buyer" ? 1 : 0,
  );
  // Demo: the dealer "types" for a few seconds, then answers. The reply is stored with a future timestamp
  // and only becomes visible once that time passes.
  if (sender === "buyer" && process.env.MHU_SIMULATE !== "0") {
    run(
      "INSERT INTO messages (id, pool_id, dealer_id, member_id, sender, kind, body, read_by_dealer, read_by_buyer, created_at) VALUES (?,?,?,?,?,?,?,1,0, datetime('now', '+5 seconds'))",
      newId("msg"), pool_id, dealer_id, member_id, "dealer", "message", dealerAutoReply(kind, text, meta, `${v.brand} ${v.model}`),
    );
  }
  return Response.json({ id });
}
