import { z } from "zod";
import { CATEGORIES, type Category, type Freebie, type LineItem } from "./pricing";

// The AI features are core to Motorheads Union and run on an LLM (Google Gemini or Groq, free tiers).
// Each one also has a deterministic fallback, used when the LLM call fails, times out or returns
// invalid output, and as an offline demo mode when no key is configured (local previews only).
// The response always says which path produced it.
//
// Configure ONE of these in .env.local (see .env.example):
//   GEMINI_API_KEY  - free key from https://aistudio.google.com/apikey  (recommended)
//   GROQ_API_KEY    - free key from https://console.groq.com/keys
// Optional: MHU_AI=gemini|groq|rules, MHU_GEMINI_MODEL, MHU_GROQ_MODEL

// "demo" = offline demo mode: no key configured (or the LLM failed), so the built-in engine answers.
export type AiSource = "gemini" | "groq" | "rules" | "demo";

export function aiProvider(): AiSource {
  const forced = process.env.MHU_AI;
  if (forced === "rules") return "rules";
  if (forced === "gemini" && process.env.GEMINI_API_KEY) return "gemini";
  if (forced === "groq" && process.env.GROQ_API_KEY) return "groq";
  if (process.env.GEMINI_API_KEY) return "gemini";
  if (process.env.GROQ_API_KEY) return "groq";
  return "demo";
}

const GEMINI_MODEL = process.env.MHU_GEMINI_MODEL || "gemini-flash-latest";
const GROQ_MODEL = process.env.MHU_GROQ_MODEL || "openai/gpt-oss-120b";
const TIMEOUT_MS = 30000;

async function callGemini(system: string, user: string, json: boolean): Promise<string> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: { temperature: 0.2, ...(json ? { responseMimeType: "application/json" } : {}) },
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const j = await res.json();
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${j.error?.message ?? "request failed"}`);
  const text = (j.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("");
  if (!text) throw new Error(`Gemini returned no text (${j.candidates?.[0]?.finishReason ?? j.promptFeedback?.blockReason ?? "unknown"})`);
  return text;
}

async function callGroq(system: string, user: string, json: boolean): Promise<string> {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
    body: JSON.stringify({
      model: GROQ_MODEL,
      temperature: 0.2,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      ...(json ? { response_format: { type: "json_object" } } : {}),
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const j = await res.json();
  if (!res.ok) throw new Error(`Groq ${res.status}: ${j.error?.message ?? "request failed"}`);
  const text = j.choices?.[0]?.message?.content;
  if (!text) throw new Error("Groq returned no text");
  return text;
}

const callLlm = (system: string, user: string, json: boolean) => (aiProvider() === "groq" ? callGroq : callGemini)(system, user, json);

/** JSON mode on both providers + the JSON Schema in the prompt; zod validates the reply. */
async function llmJson<T extends z.ZodType>(schema: T, system: string, user: string): Promise<z.infer<T>> {
  const prompt = `${system}\n\nReply with ONLY a JSON object that matches this JSON Schema:\n${JSON.stringify(z.toJSONSchema(schema))}`;
  const raw = await callLlm(prompt, user, true);
  const cleaned = raw.trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
  const parsed = schema.safeParse(JSON.parse(cleaned));
  if (!parsed.success) throw new Error(`model output didn't match schema: ${parsed.error.issues[0]?.message}`);
  return parsed.data;
}

async function llmText(system: string, user: string): Promise<string> {
  return (await callLlm(system, user, false)).trim();
}

async function withFallback<T>(label: string, viaLlm: () => Promise<T>, viaRules: () => T): Promise<T & { source: AiSource; ai_error?: string }> {
  const provider = aiProvider();
  if (provider === "gemini" || provider === "groq") {
    try {
      return { ...(await viaLlm()), source: provider };
    } catch (e) {
      console.error(`[ai:${label}] ${provider} failed, using rules:`, (e as Error).message);
      return { ...viaRules(), source: "demo", ai_error: (e as Error).message };
    }
  }
  if (provider === "demo" && !warned) {
    warned = true;
    console.warn("[ai] No GEMINI_API_KEY or GROQ_API_KEY set: AI features are running in offline demo mode (simulated answers). Add a key to .env.local for the real AI.");
  }
  return { ...viaRules(), source: provider };
}
let warned = false;

// ---------------------------------------------------------------- quote parser

const QuoteSchema = z.object({
  line_items: z.array(
    z.object({
      label: z.string(),
      amount: z.number().describe("Rupees. Negative for discounts / reductions."),
      category: z.enum(CATEGORIES),
      mandatory_claimed: z.boolean().describe("True if the dealer calls this item mandatory/compulsory."),
    }),
  ),
  freebies: z.array(z.object({ item: z.string(), value: z.number().describe("Estimated rupee value; 0 if unknown") })),
  waiting_weeks: z.number().nullable(),
});
export type ParsedQuote = { items: LineItem[]; freebies: Freebie[]; waiting_weeks: number | null };

const QUOTE_SYSTEM = `You extract Indian vehicle dealership on-road price quotations into structured line items.
Rules:
- Amounts are in rupees. Convert "1.2L"/"1.2 lakh" to 120000 and "15k" to 15000.
- Discounts, cash offers, exchange/corporate bonuses and anything marked "less" are negative amounts with category "discount".
- Handling, logistics, PDI, documentation or "service" charges go in "handling".
- Registration, HSRP, smart card and hypothecation go in "registration". Road tax/RTO goes in "rto".
- Items given free (e.g. "free floor mats worth 4,500") go in freebies, not line_items.
- Skip subtotal/total lines.
- If something is ambiguous, use "other".`;

function parseAmount(raw: string, unit?: string): number {
  const n = parseFloat(raw.replace(/,/g, ""));
  const u = (unit || "").toLowerCase();
  if (u.startsWith("l")) return Math.round(n * 100000);
  if (u === "k") return Math.round(n * 1000);
  return Math.round(n);
}

const CATEGORY_RULES: [RegExp, Category][] = [
  [/ex[\s-]?showroom|base price|vehicle price/i, "ex_showroom"],
  [/rto|road tax|life tax/i, "rto"],
  [/insurance|zero dep|bumper/i, "insurance"],
  [/tcs|tax collected/i, "tcs"],
  [/fas\s?t?tag/i, "fastag"],
  [/hsrp|registration|smart card|hypothecation|number plate/i, "registration"],
  [/handling|logistic|pdi|documentation|service charge|transport/i, "handling"],
  [/extended warranty|ew\b|shield of trust|warranty/i, "extended_warranty"],
  [/accessor|kit|package|pack/i, "accessories"],
  [/discount|offer|bonus|less|cashback|scheme|benefit/i, "discount"],
];

export function parseQuoteRules(text: string): ParsedQuote {
  const items: LineItem[] = [];
  const freebies: Freebie[] = [];
  let waiting_weeks: number | null = null;
  for (const line of text.split(/\r?\n/)) {
    const w = line.match(/(\d+)\s*(weeks?|wks?|days?|months?)/i);
    if (w && /deliver|waiting|week|days|month/i.test(line) && !/rs|₹|inr/i.test(line)) {
      const k = w[2].toLowerCase();
      waiting_weeks = k.startsWith("d") ? Math.ceil(+w[1] / 7) : k.startsWith("m") ? +w[1] * 4 : +w[1];
      continue;
    }
    if (/\btotal\b|on[\s-]?road price|grand/i.test(line)) continue;
    // A money amount has a currency marker, a lakh/k unit, or at least 4 digits ("Classic 350" is not a price).
    const nums = [...line.matchAll(/(rs\.?|₹|inr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(lakhs?|lacs?|l\b|k\b)?/gi)].filter(
      (m) => m[1] || m[3] || m[2].replace(/\D/g, "").length >= 4,
    );
    if (!nums.length) continue;
    const last = nums[nums.length - 1];
    const amount = parseAmount(last[2], last[3]);
    if (/free|complimentary/i.test(line)) {
      const item = line.replace(/^\s*(free|complimentary)\s*[:\-]?\s*/i, "").split(/\s+worth|\s*[:=]|\s+rs\.?|₹/i)[0].trim();
      freebies.push({ item: item || "Freebie", value: amount });
      continue;
    }
    const label = line.replace(/^\s*less\s*[:\-]?\s*/i, "").split(/:|=|\s[-–]\s|\brs\.?|₹/i)[0].trim() || line.trim();
    const category = CATEGORY_RULES.find(([re]) => re.test(line))?.[1] ?? "other";
    items.push({
      label,
      amount: category === "discount" ? -Math.abs(amount) : amount,
      category,
      mandatory_claimed: /mandatory|compulsory|must/i.test(line),
    });
  }
  return { items, freebies, waiting_weeks };
}

export function parseQuote(text: string) {
  return withFallback(
    "parse",
    async () => {
      const r = await llmJson(QuoteSchema, QUOTE_SYSTEM, `Quotation:\n"""\n${text}\n"""`);
      return { items: r.line_items, freebies: r.freebies, waiting_weeks: r.waiting_weeks };
    },
    () => parseQuoteRules(text),
  );
}

// ---------------------------------------------------------------- intent matcher

const IntentSchema = z.object({
  type: z.enum(["car", "bike", "any"]),
  max_budget: z.number().nullable().describe("Max ex-showroom budget in rupees, or null"),
  city: z.string().nullable().describe("One of the known city ids, or null"),
  body: z.string().nullable().describe("suv|sedan|hatchback|mpv|cruiser|roadster|adventure|naked|sport|scooter or null"),
  fuel: z.enum(["petrol", "diesel", "electric", "hybrid", "any"]),
  transmission: z.enum(["manual", "automatic", "any"]),
  keywords: z.array(z.string()).describe("Brand or model names mentioned, lowercase"),
  summary: z.string().describe("One friendly sentence restating what the buyer wants"),
});
export type Intent = Omit<z.infer<typeof IntentSchema>, never>;

export function parseIntentRules(q: string, cityIds: string[]): Intent {
  const s = q.toLowerCase();
  const type = /bike|motorcycle|scooter|two[\s-]?wheeler|enfield|duke|pulsar|apache|r15|himalayan|classic|hunter/.test(s)
    ? "bike"
    : /car|suv|sedan|hatch|mpv|family|creta|nexon|thar|swift/.test(s) ? "car" : "any";
  const b = s.match(/(\d+(?:\.\d+)?)\s*(lakhs?|lacs?|l\b|k\b)/) || s.match(/(?:under|below|budget|within)\s*₹?\s*(\d[\d,]{4,})/);
  const max_budget = b ? parseAmount(b[1], b[2]) : null;
  const city = cityIds.find((c) => s.includes(c) || (c === "bengaluru" && s.includes("bangalore")) || (c === "mumbai" && s.includes("bombay"))) ?? null;
  const bodies = ["suv", "sedan", "hatchback", "mpv", "cruiser", "roadster", "adventure", "naked", "sport", "scooter"];
  const body = bodies.find((x) => s.includes(x)) ?? (s.includes("hatch") ? "hatchback" : s.includes("touring") || s.includes("ladakh") ? "adventure" : null);
  const fuel = /electric|\bev\b/.test(s) ? "electric" : /diesel/.test(s) ? "diesel" : /hybrid/.test(s) ? "hybrid" : /petrol/.test(s) ? "petrol" : "any";
  const transmission = /automatic|\bat\b|amt|cvt|no clutch/.test(s) ? "automatic" : /manual/.test(s) ? "manual" : "any";
  const keywords = ["royal enfield", "ktm", "bajaj", "tvs", "yamaha", "honda", "triumph", "ather", "hyundai", "tata", "maruti", "kia", "mahindra", "toyota", "creta", "nexon", "thar", "classic", "hunter", "himalayan", "duke"].filter((k) => s.includes(k));
  const parts = [type === "any" ? "a vehicle" : `a ${type}`, max_budget ? `under ₹${(max_budget / 100000).toFixed(1)}L` : "", city ? `in ${city[0].toUpperCase() + city.slice(1)}` : ""];
  return { type, max_budget, city, body, fuel, transmission, keywords, summary: `Looking for ${parts.filter(Boolean).join(" ")}.` };
}

export function parseIntent(q: string, cityIds: string[]) {
  return withFallback(
    "intent",
    () => llmJson(IntentSchema, `Turn an Indian buyer's free-text wish into search filters for a group-buying vehicle marketplace. Known city ids: ${cityIds.join(", ")}. "Bangalore" means bengaluru.`, q),
    () => parseIntentRules(q, cityIds),
  );
}

// ---------------------------------------------------------------- offer Q&A + negotiation

export function askAboutOffers(context: string, question: string, rulesAnswer: () => string) {
  return withFallback(
    "ask",
    async () => ({
      answer: await llmText(
        "You are a frank, buyer-side car and bike purchase advisor in India. Answer using ONLY the offer data given. Use ₹ and Indian number formatting. Be concise: 3-6 short sentences or bullets. Never invent dealers or numbers.",
        `OFFER DATA:\n${context}\n\nBUYER QUESTION: ${question}`,
      ),
    }),
    () => ({ answer: rulesAnswer() }),
  );
}

export function draftCounterOffer(context: string, rulesDraft: () => string) {
  return withFallback(
    "counter",
    async () => ({
      draft: await llmText(
        "You write short, polite but firm negotiation messages from a group-buying platform to Indian vehicle dealers, asking them to beat the current best offer for a committed buyer group. Use only facts provided. Max 120 words. No markdown headers.",
        context,
      ),
    }),
    () => ({ draft: rulesDraft() }),
  );
}

// ---------------------------------------------------------------- group chat summary

const ChatSummarySchema = z.object({
  summary: z.string().describe("2-3 sentences: where the group stands and the mood"),
  decisions: z.array(z.string()).describe("Things the group has agreed on or that several buyers back. Max 4."),
  open_questions: z.array(z.string()).describe("Unanswered questions worth raising with a dealer or the group. Max 4."),
});
export type ChatSummary = z.infer<typeof ChatSummarySchema>;

/** transcript uses aliases ("Buyer A (ready to book)"), never real names. */
export function summarizeChat(transcript: string, facts: string, rulesSummary: () => ChatSummary) {
  return withFallback(
    "summary",
    () =>
      llmJson(
        ChatSummarySchema,
        "You summarise a group chat of people in India who are pooling together to buy the same vehicle from a dealer. Help a buyer who has just arrived catch up. Use only what the chat and pool facts say; never invent prices, dealers or agreements. Refer to people only by the aliases given. Keep each list item under 20 words.",
        `POOL FACTS:\n${facts}\n\nCHAT (oldest first):\n${transcript}`,
      ),
    rulesSummary,
  );
}
