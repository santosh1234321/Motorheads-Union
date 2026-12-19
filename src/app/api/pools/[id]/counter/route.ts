import { draftCounterOffer } from "@/lib/ai";
import { rupees } from "@/lib/pricing";
import { offersContext, poolDetail } from "@/lib/service";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const p = poolDetail((await params).id);
  if (!p) return Response.json({ error: "Pool not found" }, { status: 404 });
  if (!p.quotes.length) return Response.json({ error: "No quotes to negotiate against yet" }, { status: 409 });
  const best = p.quotes[0];
  const v = `${p.vehicle.brand} ${p.vehicle.model} ${p.vehicle.variant}`;
  const rules = () =>
    `Hi team,\n\nWe have ${p.members.length} buyers in ${p.city.name} (${p.committed} with token paid) ready to book the ${v} within ${p.buy_within_days} days. ` +
    `The best clean offer we have is a true cost of ${rupees(best.analysis.true_cost)}${best.analysis.avoidable === 0 ? " with no handling charges or forced accessories" : ""}.\n\n` +
    `Can you beat this in round 2? Please send an itemised on-road quote within 48 hours.\n\nThanks,\nMotorheads Union deals desk`;
  const context = `Write the round-2 message to all dealers except the leader.\n${offersContext(p)}\nLeader: ${best.dealer.name}. Do not reveal the leader's name.`;
  return Response.json(await draftCounterOffer(context, rules));
}
