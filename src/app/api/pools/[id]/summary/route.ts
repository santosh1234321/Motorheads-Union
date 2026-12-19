import { summarizeChat } from "@/lib/ai";
import { chatSummaryRules } from "@/lib/demo";
import { lakh } from "@/lib/pricing";
import { forum, poolDetail } from "@/lib/service";

const INTENT_LABEL = { exploring: "exploring", serious: "serious", ready: "ready to book" } as const;

/** AI catch-up summary of a pool's group chat. Names are swapped for aliases before anything goes to the model. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const p = poolDetail((await params).id);
  if (!p) return Response.json({ error: "Pool not found" }, { status: 404 });

  const posts = forum(p.id).filter((f) => f.kind === "post").slice(-60);
  const alias = new Map<string, string>();
  const who = (memberId: string | null) => {
    const key = memberId ?? "?";
    if (!alias.has(key)) alias.set(key, `Buyer ${String.fromCharCode(65 + (alias.size % 26))}${alias.size >= 26 ? Math.floor(alias.size / 26) : ""}`);
    return alias.get(key)!;
  };
  const transcript = posts.map((f) => `${who(f.member_id)} (${f.intent ? INTENT_LABEL[f.intent] : "member"}): ${f.body}`).join("\n");
  const best = p.quotes[0];
  const facts = [
    `${p.vehicle.brand} ${p.vehicle.model} ${p.vehicle.variant}, ${p.city.name}`,
    `${p.members.length} buyers (${p.intents.ready} ready to book, ${p.intents.serious} serious, ${p.intents.exploring} exploring)`,
    best ? `Best offer: ${best.dealer.name}, true cost ${lakh(best.analysis.true_cost)}, ${p.quotes.length} offers in total` : "No dealer offers yet",
    p.bookings[0] ? `Group booking day proposed: ${p.bookings[0].day}, ${p.bookings[0].going.length} going` : "No group booking day yet",
  ].join("\n");

  const result = await summarizeChat(transcript || "(no messages yet)", facts, () => chatSummaryRules(p, posts));
  return Response.json({ ...result, messages: posts.length });
}
