import { dealer, dealerSells, listPools, poolDetail } from "@/lib/service";


export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const d = dealer((await params).id);
  if (!d) return Response.json({ error: "Dealer not found" }, { status: 404 });
  const pools = listPools({ city: d.city_id })
    .filter((p) => dealerSells(d, p.vehicle, p.city_id) && p.status !== "closed")
    .map((p) => {
      const detail = poolDetail(p.id)!;
      const mine = detail.quotes.find((q) => q.dealer_id === d.id) ?? null;
      // What a dealer needs to plan: how many are ready, trade-ins to value, and group booking days at this showroom.
      const myDay = detail.bookings.find((b) => b.dealer_id === d.id);
      return { ...p, ready: detail.intents.ready, trade_ins: detail.trade_ins, booking_day: myDay ? { day: myDay.day, going: myDay.going.length } : null, commitment: detail.commitment, best: detail.quotes[0]?.analysis.true_cost ?? null, my_quote: mine && { rank: mine.rank, true_cost: mine.analysis.true_cost, round: mine.round, flags: mine.analysis.flags.length } };
    });
  return Response.json({ dealer: d, pools });
}
