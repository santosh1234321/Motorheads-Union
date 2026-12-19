import { myPools } from "@/lib/service";

// GET ?key=<browser user key> -> every pool this person is in.
export async function GET(req: Request) {
  const key = new URL(req.url).searchParams.get("key");
  if (!key) return Response.json([]);
  return Response.json(myPools(key));
}
