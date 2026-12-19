import { aiProvider } from "@/lib/ai";
import { connection } from "next/server";
import { cities, vehicles } from "@/lib/service";


export async function GET() {
  await connection(); // read the DB per request, never prerender
  return Response.json({ cities: cities(), vehicles: vehicles(), ai: aiProvider() });
}
