# AI in Motorheads Union

This page lists every AI component in the project, the model behind it, how its output is constrained, and what happens without an API key. It also says plainly what is **not** AI, because that matters as much in a pricing product.

## At a glance

| # | AI component | AI task | Where it's used | Input → output | Code |
|---|---|---|---|---|---|
| 1 | **Natural-language search** | Intent extraction (NLU → structured filters) | Home page search | "Royal Enfield under 2.5 lakh in Bangalore" → `{type, max_budget, city, body, fuel, transmission, keywords, summary}` | [`parseIntent`](../src/lib/ai.ts#L225), [`/api/match`](../src/app/api/match/route.ts) |
| 2 | **Quote parser** | Information extraction from unstructured text | Dealer portal, quote composer | Pasted WhatsApp/PDF quote text → typed line items with categories, freebies, waiting time | [`parseQuote`](../src/lib/ai.ts#L183), [`/api/quotes/parse`](../src/app/api/quotes/parse/route.ts) |
| 3 | **Deal advisor** | Grounded question answering over structured context | Offers tab, "Ask the deal advisor" | Buyer question + all offers in the pool → short answer | [`askAboutOffers`](../src/lib/ai.ts#L235), [`/api/pools/[id]/ask`](../src/app/api/pools/[id]/ask/route.ts) |
| 4 | **Counter-offer writer** | Controlled text generation (drafting) | Offers tab, "Negotiation round 2" | Offers + group facts → ≤120-word message to dealers, editable before sending | [`draftCounterOffer`](../src/lib/ai.ts#L248), [`/api/pools/[id]/counter`](../src/app/api/pools/[id]/counter/route.ts) |

All four sit behind one provider-agnostic layer, [`src/lib/ai.ts`](../src/lib/ai.ts), and all four have a deterministic fallback.

## Models and providers (free tier only)

| Provider | Default model | API used | JSON mode | Key |
|---|---|---|---|---|
| **Google Gemini** (recommended) | `gemini-flash-latest` | Gemini API `models/{model}:generateContent` (REST) | `generationConfig.responseMimeType: "application/json"` | `GEMINI_API_KEY`, free at https://aistudio.google.com/apikey |
| **Groq** | `openai/gpt-oss-120b` | OpenAI-compatible `/openai/v1/chat/completions` (REST) | `response_format: { type: "json_object" }` | `GROQ_API_KEY`, free at https://console.groq.com/keys |

- Called with plain `fetch`, so there's no SDK dependency, and switching providers means swapping one function.
- `temperature: 0.2` (extraction and advice should be consistent, not creative), 30-second timeout.
- Provider choice: `MHU_AI=gemini|groq|rules` forces one; otherwise Gemini if its key is set, then Groq, then the built-in engine.
- Model override: `MHU_GEMINI_MODEL`, `MHU_GROQ_MODEL`.
- Free-tier rate limits change over time and depend on the model; check [Gemini rate limits](https://ai.google.dev/gemini-api/docs/rate-limits) and [Groq rate limits](https://console.groq.com/docs/rate-limits). Each feature makes **one** LLM call per user action, so a demo stays well within them.

## How the LLM is kept in check

| Technique | How it's done here |
|---|---|
| **Structured output** | For extraction tasks the expected shape is a **Zod schema** (`QuoteSchema`, `IntentSchema`). `z.toJSONSchema()` turns it into JSON Schema that goes into the prompt, the provider's JSON mode is on, and the reply is **validated with Zod**. Anything that doesn't match is rejected. See [`llmJson`](../src/lib/ai.ts#L74). |
| **Constrained vocabularies** | Categories are enums (`ex_showroom`, `rto`, `insurance`, `tcs`, `handling`, `accessories`, `discount`, ...); city must be one of the known ids. The model can't invent a category. |
| **Domain rules in the prompt** | The quote prompt teaches Indian conventions: "1.2L" = 120000, "15k" = 15000, "Less:" lines are discounts, HSRP/hypothecation are registration, free items go to freebies, skip totals. See [`QUOTE_SYSTEM`](../src/lib/ai.ts#L116). |
| **Grounding** | The advisor and counter-offer writer receive the pool's offers as a plain-text context built by [`offersContext()`](../src/lib/service.ts#L135) and are told to use **only** that data and never invent dealers or numbers. |
| **LLM never does the money maths** | The model only extracts or explains. The on-road benchmark, padding detection, true cost and ranking are computed by deterministic code in [`pricing.ts`](../src/lib/pricing.ts). A wrong extraction shows up as a visible line item the dealer can fix; it can't silently change a price. |
| **Human in the loop** | Dealers see parsed line items and can edit or delete rows before submitting (padding is re-analysed live). Counter-offers appear in an editable box; nothing is sent automatically. |
| **Graceful degradation** | [`withFallback`](../src/lib/ai.ts#L87): if there's no key, or the call fails, times out or returns invalid JSON, the rule engine answers instead. The error is logged and returned as `ai_error`. |
| **Transparency** | Every AI response carries a `source`: `gemini`, `groq`, `rules` or `demo`. The UI shows it as a tag ("✦ Gemini", "✦ Demo AI (simulated)"). |
| **Data minimisation** | Only the text needed is sent: the search phrase, the quote text, or the offers summary plus the question. No buyer names, phone numbers or emails go to the model. |

## Without an API key (the default demo)

| AI component | What answers instead | Code |
|---|---|---|
| Natural-language search | Regex/keyword intent parser (budget in lakh/k, city aliases like Bangalore → bengaluru, body type, fuel, transmission, brand keywords) | [`parseIntentRules`](../src/lib/ai.ts#L208) |
| Quote parser | Line-by-line rule parser: money detection (currency marker, lakh/k unit, or ≥4 digits so "Classic 350" isn't a price), category regexes, "mandatory" detection, freebies, waiting time | [`parseQuoteRules`](../src/lib/ai.ts#L147) |
| Deal advisor | Keyword routing of the question (push back / fastest / insurance / EMI / TCS / why more expensive / which to pick / a named dealer) into templates filled with the **real** offer numbers | [`advisorAnswer`](../src/lib/demo.ts#L13) |
| Counter-offer writer | Template built from the group size, tokens paid, buying timeline and the best offer's true cost | [`/api/pools/[id]/counter`](../src/app/api/pools/[id]/counter/route.ts) |

These are labelled **"✦ Demo AI (simulated)"** in the UI: they behave like the AI feature for demo purposes but are not machine learning.

## What is NOT AI

To avoid overclaiming:

- **Pricing engine** ([`pricing.ts`](../src/lib/pricing.ts)): on-road benchmark (ex-showroom + state road tax + insurance estimate + 1% TCS above ₹10L + FASTag + registration), padding flags (handling charges, insurance more than 15% above the estimate, "mandatory" accessories, RTO deviation, extended warranty), true cost and ranking. All deterministic rules.
- **Search ranking**: after intent extraction, vehicles and pools are scored with fixed weights in [`/api/match`](../src/app/api/match/route.ts).
- **Demo simulations** ([`demo.ts`](../src/lib/demo.ts)): dealer auto-replies, other buyers' replies in the group chat, dealers' round-2 responses and simulated joins are **keyword-triggered templates**, written to stand in for real people in a solo demo.
- **Vehicle photos** are real photographs from Wikimedia Commons, not AI-generated.

Also not used: embeddings, vector databases, fine-tuning, agents or tool calling, image models, paid APIs.

## AI concepts this project demonstrates

| Concept | Where |
|---|---|
| LLM-based information extraction from messy real-world documents | Quote parser |
| Natural-language understanding → structured query (text-to-filters) | Search |
| Structured generation with JSON Schema and runtime validation (Zod) | `llmJson` |
| Grounded generation / context injection to limit hallucination | Deal advisor, counter-offer |
| Provider abstraction (Gemini ↔ Groq, OpenAI-compatible API) | `callLlm` |
| Hybrid AI: LLM + deterministic rules, with the LLM kept out of numeric decisions | `pricing.ts` + `ai.ts` |
| Fallbacks, timeouts and source attribution for reliable AI UX | `withFallback`, `SourceTag` |
| Human-in-the-loop review of AI output | Quote composer, counter-offer editor |

## Ideas for the next AI step

- **Evaluation set**: 30-50 real (anonymised) dealer quotes with hand-labelled line items; measure the parser's field-level accuracy for LLM vs rules, and per provider.
- **Retrieval for policy questions**: index state RTO rules, TCS and insurance regulations so the advisor can cite them (true RAG with embeddings).
- **Quote OCR**: let dealers upload a photo or PDF of the quote, with a vision-capable model reading it.
- **Chat summaries**: a daily "what the group decided" summary at the top of each pool's group chat.
- **Price prediction**: once real transactions exist, predict a fair discount per model, city and month (the "what others paid" curve).
