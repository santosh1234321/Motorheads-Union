# Architecture

Motorheads Union is a single **Next.js** application: React pages and JSON API routes in one process, backed by a local **SQLite** file. A free-tier LLM (Google Gemini or Groq) powers the five AI features and is the only network dependency. A rule-based fallback keeps every feature working if the LLM fails, and doubles as an offline demo mode when no key is set.

## System overview

```mermaid
flowchart LR
  subgraph Browser
    B[Buyer UI<br/>home · pools · offers · chat · book · my pools]
    D[Dealer portal<br/>pools · inbox · quote composer]
    LS[(localStorage<br/>user key, memberships)]
  end

  subgraph NextApp["Next.js 16 app (Node 24)"]
    API[API route handlers<br/>src/app/api/*]
    SVC[Domain services<br/>service.ts]
    PRC[Pricing engine<br/>pricing.ts · deterministic]
    AI[AI layer<br/>ai.ts]
    RULES[Rule engine<br/>fallback + offline demo]
    DEMO[Demo simulator<br/>demo.ts]
    DB[(SQLite<br/>data/motorheads.db<br/>node:sqlite)]
    SEED[Seeder<br/>seed.ts]
  end

  subgraph External["LLM providers (free tier, one required)"]
    GEM[Google Gemini API]
    GRQ[Groq API]
  end

  B -- fetch JSON, polls every 3-5 s --> API
  D -- fetch JSON --> API
  B --- LS
  API --> SVC --> DB
  SVC --> PRC
  API --> AI
  AI -- key set --> GEM
  AI -- key set --> GRQ
  AI -- LLM error / no key --> RULES
  API --> DEMO --> DB
  SEED -- first request --> DB
```

### Layers

| Layer | Files | Responsibility |
|---|---|---|
| **Pages (client components)** | `src/app/**/page.tsx` | Render UI, call the API with `fetch`, poll for chat updates |
| **UI components** | `src/components/*` | Reusable pieces: pool header + tabs, group chat, dealer contact panel, progress bars |
| **API routes** | `src/app/api/**/route.ts` | Thin HTTP handlers: validate input, check membership, call services |
| **Domain services** | `src/lib/service.ts` | Queries and aggregates: pool detail, ranked quotes, inbox, forum, bookings, my pools |
| **Pricing engine** | `src/lib/pricing.ts` | On-road benchmark per city and quote analysis (padding flags, true cost). Pure functions, no AI |
| **AI layer** | `src/lib/ai.ts` | The five AI features: Gemini/Groq calls, prompts, structured output, validation, fallback. See [AI.md](AI.md) |
| **Fallbacks and simulator** | `src/lib/demo.ts` | Rule-based answers for the advisor and chat summary, plus local simulations of other buyers and dealers |
| **Persistence** | `src/lib/db.ts`, `src/lib/seed.ts` | Schema, connection singleton, demo data seeding |

### Key design decisions

- **One deployable, no infrastructure.** Next.js serves both UI and API; SQLite is a file; `node:sqlite` is built into Node, so `npm install && npm run dev` is the whole setup.
- **AI-first, with a safety net.** The AI features are the product: search, quote parsing, the deal advisor, counter-offers and chat summaries all run on an LLM. Each also has a deterministic path for when the LLM fails (or no key is set in a local preview), and every response carries a `source` (`gemini`, `groq`, `rules` or `demo`) that the UI shows.
- **Money maths is never done by the LLM.** The model only *extracts* (quote text → line items) and *explains*. Benchmarks, true cost, padding and ranking come from `pricing.ts`.
- **Identity is simulated.** A random per-browser key in `localStorage` stands in for a login and links one person across several pools.
- **Polling instead of websockets.** Chats poll every 3-5 s. Simple and good enough locally. A real deployment would use SSE or websockets.
- **Simulations are explicit.** Simulated events (dealer auto-replies, other buyers' replies, round-2 responses) are written to the same tables as real ones, with future timestamps where a delay is wanted. Set `MHU_SIMULATE=0` to turn auto-replies off.

## App components

### Pages

| Route | Who | What |
|---|---|---|
| `/` | Buyer | AI search box, platform stats, trending car / bike pools, how it works |
| `/pools` | Buyer | Browse pools by city and type; start a pool (preferred size, min = half) |
| `/pools/[id]` | Buyer | **Offers tab**: group progress, ranked offers, padding flags, deal advisor, round 2, deal certificate, dealers list, benchmark |
| `/pools/[id]/chat` | Buyer | **Group chat tab**: buyer chat, intent filter, who's here, next booking day |
| `/pools/[id]/book` | Buyer | **Book together tab**: propose a day and dealer, RSVP |
| `/me` | Buyer | My pools across models, side-by-side comparison, "view as demo buyer" |
| `/dealer` | Dealer | Pick a demo dealer; pools, ready buyers, trade-ins, booking days; inbox; quote composer |
| `/credits` | Anyone | Photo attributions |

### Components (`src/components`)

| Component | Purpose |
|---|---|
| `PoolHeader` | Vehicle header and the Offers / Group chat / Book together tab bar with counts |
| `GroupChat` | Pool chat with polling, intent badges, filter, quick starters, intent switcher |
| `ContactPanel` | Slide-over with dealer contact card and the private buyer ↔ dealer thread (message, callback, test drive) |
| `VehiclePhoto` | Photo with credit lookup; placeholder when no free photo exists |
| `Logo` | Tyre-and-rim SVG logo (also `src/app/icon.svg` favicon) |
| `ui.tsx` | `useApi` fetch hook, `post`, cards, badges, progress bars, intent helpers, membership hooks |

## Data model

```mermaid
erDiagram
  cities ||--o{ dealers : has
  cities ||--o{ pools : hosts
  vehicles ||--o{ pools : "is pooled in"
  pools ||--o{ members : has
  pools ||--o{ quotes : receives
  dealers ||--o{ quotes : sends
  members }o--o| quotes : "opts into"
  pools ||--o{ messages : scopes
  dealers ||--o{ messages : "talks in"
  members ||--o{ messages : "talks in"
  pools ||--o{ forum_posts : "group chat"
  members |o--o{ forum_posts : writes
  pools ||--o{ booking_days : plans
  booking_days ||--o{ booking_rsvps : has
  members ||--o{ booking_rsvps : joins

  cities { text id PK  text state  real car_road_tax  real bike_road_tax }
  vehicles { text id PK  text type  text brand  text model  text variant  int ex_showroom }
  dealers { text id PK  text city_id FK  text vehicle_type  json brands  real rating  text email }
  pools { text id PK  text vehicle_id FK  text city_id FK  int target_size  int min_size  text status }
  members { text id PK  text pool_id FK  text name  text intent  text user_key  int trade_in  text opted_quote_id }
  quotes { text id PK  text pool_id FK  text dealer_id FK  int round  json line_items  json freebies  text parsed_by }
  messages { text id PK  text sender  text kind  text body  json meta  int read_by_dealer  int read_by_buyer }
  forum_posts { text id PK  text pool_id FK  text member_id FK  text kind  text body }
  booking_days { text id PK  text pool_id FK  date day  text dealer_id FK }
  booking_rsvps { text booking_id FK  text member_id FK }
```

**Pool lifecycle:** `forming` (below `min_size`) → `bidding` (dealers can quote; buyers keep joining with no cap) → `closed`.

**Quote ranking:** the latest quote per dealer is analysed by `analyzeQuote()` and sorted by true cost = payable − TCS (claimable against income tax) − value of freebies.

## Key flows

### Buyer search (AI)

```mermaid
sequenceDiagram
  participant U as Buyer
  participant API as POST /api/match
  participant AI as ai.parseIntent
  participant LLM as Gemini / Groq
  U->>API: "Royal Enfield under 2.5 lakh in Bangalore"
  API->>AI: query + known city ids
  alt LLM (normal path)
    AI->>LLM: system prompt + JSON Schema (from Zod)
    LLM-->>AI: JSON
    AI->>AI: Zod validates (fallback to rules on failure)
  else offline demo mode (no key)
    AI->>AI: regex rule engine
  end
  AI-->>API: {type, max_budget, city, body, fuel, ...}
  API->>API: deterministic scoring of vehicles + open pools
  API-->>U: matches, reasons, existing pools
```

### Dealer quote → ranked offer

```mermaid
sequenceDiagram
  participant D as Dealer
  participant P as POST /api/quotes/parse
  participant Q as POST /api/quotes
  participant PR as pricing.analyzeQuote
  D->>P: pasted WhatsApp / PDF quote text
  P-->>D: line items (AI or rules) + live padding flags
  D->>D: edits rows, sees re-analysis instantly
  D->>Q: submit
  Q->>Q: check pool is bidding + dealer sells this brand in this city
  Q-->>D: stored as next round
  Note over PR: buyers' Offers tab re-ranks by true cost
```

### Group coordination

Join (with intent and trade-in) → group chat (system events for joins, intent changes, unlocks, revised offers) → **Book together** day with RSVPs → pick an offer → deal certificate → buy at the showroom.

## API reference

All endpoints return JSON. Membership is checked server-side for anything a member does.

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/meta` | Which AI provider is active |
| POST | `/api/match` | Free-text search → intent (AI) → matching vehicles and pools |
| GET / POST | `/api/pools` | List pools (filter `city`, `type`) / create or reuse a pool |
| GET | `/api/pools/[id]` | Full pool detail: benchmark, members, ranked quotes, intents, bookings |
| POST | `/api/pools/[id]/join` | Join with name, token, finance, intent, trade-in |
| POST | `/api/pools/[id]/optin` | Choose (or un-choose) an offer |
| POST | `/api/pools/[id]/intent` | Change buyer intent |
| POST | `/api/pools/[id]/ask` | Deal advisor Q&A (AI) |
| POST | `/api/pools/[id]/counter` | Draft a round-2 counter-offer (AI) |
| POST | `/api/pools/[id]/summary` | Catch-up summary of the group chat (AI) |
| GET / POST | `/api/pools/[id]/forum` | Read / post in the group chat |
| POST | `/api/pools/[id]/booking` | Propose a booking day, RSVP, or leave |
| POST | `/api/pools/[id]/simulate` | Demo: simulate buyers joining or dealers answering round 2 |
| GET / POST | `/api/messages` | Buyer ↔ dealer thread, unread counts / send |
| GET | `/api/dealers` | Dealers (filter `city`) |
| GET | `/api/dealers/[id]` | Dealer dashboard: eligible pools, rank, ready buyers, trade-ins, bookings |
| GET | `/api/dealers/[id]/inbox` | Dealer's buyer conversations |
| POST | `/api/quotes/parse` | Quote text → line items (AI) + analysis |
| POST | `/api/quotes` | Submit a quote |
| GET | `/api/me` | All pools for a user key |

## Moving beyond the demo

| Demo shortcut | Production replacement |
|---|---|
| `localStorage` user key | Real auth (OTP login), dealer KYC / verification |
| SQLite file | Postgres (schema maps 1:1) |
| Polling | Server-sent events or websockets |
| Simulated token | Payment gateway with refundable escrow |
| Simulated replies | Real dealers. Keep the simulator for tests |
| Offline demo mode | Always run with an LLM key; keep the rule engine only as the failure fallback |
| Single process | Same Next.js app on any Node host; the LLM call is the only external dependency |
