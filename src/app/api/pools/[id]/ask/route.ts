import { askAboutOffers } from "@/lib/ai";
import { advisorAnswer } from "@/lib/demo";
import { offersContext, poolDetail } from "@/lib/service";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const p = poolDetail((await params).id);
  if (!p) return Response.json({ error: "Pool not found" }, { status: 404 });
  const { question } = await req.json();
  if (!question) return Response.json({ error: "question is required" }, { status: 400 });

  const rules = () => advisorAnswer(p, question);
  return Response.json(await askAboutOffers(offersContext(p), question, rules));
}
