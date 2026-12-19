import { dealerInbox } from "@/lib/service";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return Response.json(dealerInbox((await params).id));
}
