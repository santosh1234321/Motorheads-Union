import { simulateJoins, simulateRound2 } from "@/lib/demo";

// Demo-only controls: fake what other buyers and dealers would do over days, in one click.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { action, count = 3 } = await req.json();
  if (action === "joins") return Response.json(simulateJoins(id, Math.min(10, Math.max(1, Number(count)))) ?? { error: "Pool not found" });
  if (action === "round2") return Response.json(simulateRound2(id));
  return Response.json({ error: "Unknown action" }, { status: 400 });
}
