import { poolDetail } from "@/lib/service";


export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const p = poolDetail((await params).id);
  return p ? Response.json(p) : Response.json({ error: "Pool not found" }, { status: 404 });
}
