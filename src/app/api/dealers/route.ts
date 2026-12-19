import { dealers } from "@/lib/service";


export function GET(req: Request) {
  return Response.json(dealers(new URL(req.url).searchParams.get("city") || undefined));
}
