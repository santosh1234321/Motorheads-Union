import { parseQuote } from "@/lib/ai";
import { analyzeQuote } from "@/lib/pricing";
import { poolDetail } from "@/lib/service";

// Preview only: parse a pasted quotation and show the analysis before submitting.
export async function POST(req: Request) {
  const { pool_id, text } = await req.json();
  const p = poolDetail(pool_id);
  if (!p) return Response.json({ error: "Pool not found" }, { status: 404 });
  if (!text?.trim()) return Response.json({ error: "Paste a quotation first" }, { status: 400 });
  const parsed = await parseQuote(text);
  return Response.json({ ...parsed, analysis: analyzeQuote(parsed.items, parsed.freebies, p.benchmark), benchmark: p.benchmark });
}
