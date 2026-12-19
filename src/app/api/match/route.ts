import { parseIntent } from "@/lib/ai";
import { benchmark } from "@/lib/pricing";
import { cities, listPools, vehicles } from "@/lib/service";

// Free-text wish -> structured intent (AI) -> deterministic scoring of vehicles + open pools.
export async function POST(req: Request) {
  const { query } = await req.json();
  if (!query?.trim()) return Response.json({ error: "Tell us what you're looking for" }, { status: 400 });
  const cs = cities();
  const intent = await parseIntent(query, cs.map((c) => c.id));
  const city = cs.find((c) => c.id === intent.city) ?? null;

  const scored = vehicles()
    .filter((v) => intent.type === "any" || v.type === intent.type)
    .map((v) => {
      let score = 0;
      const why: string[] = [];
      if (intent.max_budget) {
        if (v.ex_showroom > intent.max_budget * 1.08) return null;
        score += 2;
        if (v.ex_showroom <= intent.max_budget) why.push("within budget");
        else why.push("slightly over budget");
      }
      if (intent.body && v.body === intent.body) {
        score += 3;
        why.push(v.body);
      }
      if (intent.fuel !== "any" && v.fuel === intent.fuel) {
        score += 2;
        why.push(v.fuel);
      }
      if (intent.transmission !== "any" && v.transmission === intent.transmission) {
        score += 2;
        why.push(v.transmission);
      }
      const name = `${v.brand} ${v.model}`.toLowerCase();
      if (intent.keywords.some((k) => name.includes(k.toLowerCase()))) {
        score += 5;
        why.push("matches what you named");
      }
      return { vehicle: v, score, why };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .sort((a, b) => b.score - a.score || a.vehicle.ex_showroom - b.vehicle.ex_showroom)
    .slice(0, 6);

  const pools = listPools({ vehicleIds: scored.map((s) => s.vehicle.id) });
  const results = scored.map((s) => {
    // If the buyer named a city, only that city's pools are useful to them.
    const vp = pools.filter((p) => p.vehicle_id === s.vehicle.id && (!city || p.city_id === city.id)).sort((a, b) => b.member_count - a.member_count);
    return { ...s, on_road: city ? benchmark(s.vehicle, city).total : null, pools: vp.slice(0, 3) };
  });
  // Joining an existing pool beats starting a new one, so surface those first (sort is stable).
  results.sort((a, b) => Number(b.pools.length > 0) - Number(a.pools.length > 0));
  return Response.json({ intent, results });
}
