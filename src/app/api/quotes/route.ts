import { newId, one, run } from "@/lib/db";
import { CATEGORIES, type LineItem } from "@/lib/pricing";
import { dealer, dealerSells, poolDetail } from "@/lib/service";

export async function POST(req: Request) {
  const { pool_id, dealer_id, line_items, freebies = [], waiting_weeks = null, raw_text = null, parsed_by = "manual", notes = null } = await req.json();
  const p = poolDetail(pool_id);
  const d = dealer(dealer_id);
  if (!p || !d) return Response.json({ error: "Unknown pool or dealer" }, { status: 404 });
  if (p.status !== "bidding") return Response.json({ error: "This pool hasn't reached its minimum size yet" }, { status: 409 });
  if (!dealerSells(d, p.vehicle, p.city_id)) return Response.json({ error: "Dealer isn't authorised for this brand/city" }, { status: 403 });
  const items = (line_items as LineItem[]).filter((i) => i && typeof i.amount === "number" && (CATEGORIES as readonly string[]).includes(i.category));
  if (!items.some((i) => i.category === "ex_showroom")) return Response.json({ error: "Quote must include an ex-showroom line" }, { status: 400 });
  const prev = one<{ r: number | null }>("SELECT MAX(round) AS r FROM quotes WHERE pool_id = ? AND dealer_id = ?", pool_id, dealer_id);
  const id = newId("q");
  run(
    "INSERT INTO quotes (id, pool_id, dealer_id, round, raw_text, line_items, freebies, waiting_weeks, notes, parsed_by) VALUES (?,?,?,?,?,?,?,?,?,?)",
    id, pool_id, dealer_id, (prev?.r ?? 0) + 1, raw_text, JSON.stringify(items), JSON.stringify(freebies), waiting_weeks, notes, parsed_by,
  );
  const after = poolDetail(pool_id)!;
  return Response.json({ id, rank: after.quotes.find((q) => q.id === id)?.rank, of: after.quotes.length });
}
