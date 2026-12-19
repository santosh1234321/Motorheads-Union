import { newId, one, run } from "@/lib/db";
import { minSizeFor } from "@/lib/seed";
import { listPools } from "@/lib/service";


export function GET(req: Request) {
  const u = new URL(req.url);
  return Response.json(listPools({ city: u.searchParams.get("city") || undefined, type: u.searchParams.get("type") || undefined }));
}

export async function POST(req: Request) {
  const { vehicle_id, city_id, target_size = 10, name } = await req.json();
  if (!vehicle_id || !city_id || !name) return Response.json({ error: "vehicle_id, city_id and name are required" }, { status: 400 });
  // Don't fragment demand: reuse an open pool for the same vehicle + city.
  const existing = one<{ id: string }>("SELECT id FROM pools WHERE vehicle_id = ? AND city_id = ? AND status != 'closed'", vehicle_id, city_id);
  const poolId = existing?.id ?? newId("p");
  const target = Math.max(3, Math.min(100, +target_size || 10));
  if (!existing) run("INSERT INTO pools (id, vehicle_id, city_id, target_size, min_size) VALUES (?,?,?,?,?)", poolId, vehicle_id, city_id, target, minSizeFor(target));
  const memberId = newId("m");
  run("INSERT INTO members (id, pool_id, name, token_paid) VALUES (?,?,?,1)", memberId, poolId, String(name).slice(0, 40));
  return Response.json({ pool_id: poolId, member_id: memberId, reused: Boolean(existing) });
}
