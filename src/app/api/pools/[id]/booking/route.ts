import { newId, one, run } from "@/lib/db";
import { systemPost } from "@/lib/service";

// POST { member_id, action: "propose", day, dealer_id } -> propose a group booking day
// POST { member_id, action: "rsvp" | "leave", booking_id } -> join or leave one
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { member_id, action, day, dealer_id = null, booking_id } = await req.json();
  const m = one<{ pool_id: string; name: string }>("SELECT pool_id, name FROM members WHERE id = ?", member_id);
  if (!m || m.pool_id !== id) return Response.json({ error: "Join the pool first" }, { status: 403 });

  if (action === "propose") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(day))) return Response.json({ error: "Pick a date" }, { status: 400 });
    const bid = newId("b");
    run("INSERT INTO booking_days (id, pool_id, day, dealer_id, proposed_by) VALUES (?,?,?,?,?)", bid, id, day, dealer_id, member_id);
    run("INSERT INTO booking_rsvps (booking_id, member_id) VALUES (?,?)", bid, member_id);
    const d = dealer_id ? one<{ name: string }>("SELECT name FROM dealers WHERE id = ?", dealer_id) : null;
    systemPost(id, `${m.name} proposed booking together on ${new Date(day).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}${d ? ` with ${d.name}` : ""}.`);
    return Response.json({ id: bid });
  }
  const b = one<{ pool_id: string }>("SELECT pool_id FROM booking_days WHERE id = ?", booking_id);
  if (!b || b.pool_id !== id) return Response.json({ error: "Booking day not found" }, { status: 404 });
  if (action === "rsvp") {
    run("INSERT OR IGNORE INTO booking_rsvps (booking_id, member_id) VALUES (?,?)", booking_id, member_id);
    systemPost(id, `${m.name} is in for the group booking day.`);
  } else if (action === "leave") {
    run("DELETE FROM booking_rsvps WHERE booking_id = ? AND member_id = ?", booking_id, member_id);
  } else return Response.json({ error: "Unknown action" }, { status: 400 });
  return Response.json({ ok: true });
}
