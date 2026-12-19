# Motorheads Union

**Don't negotiate alone. Bring your crew of buyers.**

Motorheads Union is a group-buying platform for new cars and motorcycles in India. Buyers who want the same model in the same city join a **pool**. Authorised dealers compete for the whole group with itemised on-road quotes. Every buyer then compares offers and buys individually, at a price no single buyer could get alone.

![Motorheads Union home page](docs/screenshots/home.png)

> **Status: concept demo.** It runs entirely on your machine with no cloud services and no API keys. All dealers, buyers, chat replies and AI answers in the demo are fictional or simulated. Prices, road tax and insurance figures are indicative estimates.

---

## The problem

Buying a vehicle in India means negotiating alone against a dealer who does this every day. On-road quotes hide padding: handling charges, inflated insurance, "mandatory" accessories, unclear TCS. Every buyer re-fights the same battle at every showroom. Dealers, meanwhile, would happily trade margin for guaranteed volume, but they have no way to find a committed group.

## How it works

1. **Find or start a pool.** Search in plain English ("Royal Enfield under 2.5 lakh in Bangalore"). The app turns your wish into filters and shows matching pools.
2. **The pool grows.** Each pool has a *preferred* size (e.g. 20). Dealers can start quoting at half that, and there's no upper limit: more buyers mean more bargaining power.
3. **Dealers compete.** Authorised dealers for that brand and city send itemised quotes. The app parses them, finds padding and ranks them by **true cost**: what you pay, minus claimable TCS and the value of freebies.
4. **Buyers coordinate.** A group chat per pool, buyer intent tags (*exploring / serious / ready to book*), and a **Book together** day, when serious buyers walk in together.
5. **Each buyer decides.** Pick an offer, get a **deal certificate** with a locked price to show at the showroom, or walk away. No one is forced to buy.

**Business model:** free for buyers. Dealers pay a fee per completed sale. This isn't implemented in the demo.

## Features

| Area | What's there |
|---|---|
| **Discovery** | Natural-language search (AI), browse by city / car or bike, trending pools, start a pool |
| **Pools** | Flexible size (minimum / preferred / unlimited), group strength meter, commitment score, refundable token (simulated) |
| **Offers tab** | Ranked dealer quotes, padding flags, best-case price, line items, offer validity (7 days), "I'd buy at this price", deal certificate |
| **AI deal advisor** | Ask questions about the offers. Draft a round-2 counter-offer to dealers |
| **Group chat tab** | Buyer-to-buyer chat, intent badges, "serious & ready only" filter, "also in another pool" badges, who's here panel |
| **Book together tab** | Propose a booking day with a dealer, RSVP, leverage hints |
| **Buyer ↔ dealer** | Private chat, callback request, test-drive booking, dealer contact card, unread badges |
| **My pools** | Every pool you're in, side-by-side comparison for buyers deciding between models |
| **Dealer portal** | Pools for your brands and city, ready buyers / trade-ins / booking days, buyer inbox, quote composer with AI parsing and live padding check |
| **Demo layer** | One-click simulations (buyers joining, dealers answering round 2), dealer and buyer auto-replies |

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/pools.png" alt="Browse pools"><br><b>Browse pools</b>: one model, one city, flexible group size</td>
    <td width="50%"><img src="docs/screenshots/ai-search.png" alt="AI search results"><br><b>AI search</b>: plain English turned into filters and matching pools</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/pool-offers.png" alt="Pool offers tab"><br><b>Offers tab</b>: quotes ranked by true cost, padding flagged</td>
    <td><img src="docs/screenshots/ai-advisor.png" alt="Deal advisor and counter-offer"><br><b>Deal advisor</b>: questions answered from the offers; round-2 counter-offer draft</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/pool-chat.png" alt="Pool group chat"><br><b>Group chat tab</b>: buyers coordinate, tagged by how close they are to buying</td>
    <td><img src="docs/screenshots/pool-book.png" alt="Book together"><br><b>Book together tab</b>: serious buyers pick a day to book with one dealer</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/dealer-chat.png" alt="Contact a dealer"><br><b>Contact dealer</b>: private chat, callback request, test-drive booking</td>
    <td><img src="docs/screenshots/my-pools.png" alt="My pools"><br><b>My pools</b>: compare pools when deciding between models</td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/dealer-portal.png" alt="Dealer portal"><br><b>Dealer portal</b>: buyer inbox, ready buyers, trade-ins, booking days and quotes</td>
  </tr>
</table>

## Quick start

Requirements: **Node.js 22.13+** (Node 24 recommended; the app uses the built-in `node:sqlite` module). Nothing else to install: no database server, no Docker, no API keys.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

The SQLite database is created and seeded automatically on the first request (`data/motorheads.db`).

| Script | What it does |
|---|---|
| `npm run dev` | Start the dev server on port 3000 |
| `npm run build` / `npm start` | Production build / serve |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no emit |
| `npm run reset-db` | Delete the demo database; it reseeds on the next request. Stop the dev server first on Windows. |

### Optional: real AI instead of the simulated engine

Copy `.env.example` to `.env.local` and add **one** free key, then restart:

```bash
GEMINI_API_KEY=...   # free at https://aistudio.google.com/apikey  (recommended)
# or
GROQ_API_KEY=...     # free at https://console.groq.com/keys
```

Without a key, every AI feature still works through the built-in rule engine. See **[docs/AI.md](docs/AI.md)** for exactly what is AI and what isn't.

## Tech stack

| Layer | Tool | Why |
|---|---|---|
| Framework | **Next.js 16** (App Router, Turbopack) | UI and API in one app, file-based routing |
| UI | **React 19**, **Tailwind CSS 4** | Fast iteration, no component library needed |
| Language | **TypeScript 5** | One type system from DB rows to UI |
| Database | **SQLite** via Node's built-in `node:sqlite` | Zero-install, single file, perfect for a local demo |
| Validation | **Zod 4** | Validates LLM output and generates JSON Schema for prompts |
| AI (optional) | **Google Gemini API** or **Groq API**, free tiers, plain `fetch` | No SDK lock-in; see [docs/AI.md](docs/AI.md) |
| Images | Wikimedia Commons (free licences) | Real vehicle photos with attribution at `/credits` |
| Tooling | ESLint 10 (`eslint-config-next`) | Lint |

No cloud provider, no auth service, no payment gateway: all of those are simulated for the demo.

## Project structure

```
motorheads-union/
├── docs/
│   ├── ARCHITECTURE.md      system design, data model, flows, API reference
│   ├── AI.md                every AI component, prompts, guardrails, fallbacks
│   └── screenshots/         README images (captured from the production build)
├── public/vehicles/         vehicle photos (Wikimedia Commons)
├── src/
│   ├── app/                 pages (App Router) and API route handlers
│   │   ├── page.tsx                 home: AI search, stats, trending pools
│   │   ├── pools/                   browse + create; pools/[id] Offers / chat / book tabs
│   │   ├── me/                      My pools
│   │   ├── dealer/                  dealer portal
│   │   ├── credits/                 photo attributions
│   │   └── api/                     REST endpoints (see docs/ARCHITECTURE.md)
│   ├── components/          UI components (GroupChat, ContactPanel, PoolHeader, ...)
│   └── lib/
│       ├── db.ts            SQLite connection + schema
│       ├── seed.ts          demo cities, vehicles, dealers, pools, quotes, chats
│       ├── pricing.ts       on-road benchmark + quote analysis (deterministic)
│       ├── ai.ts            LLM providers, structured output, rule-engine fallbacks
│       ├── demo.ts          simulations: advisor answers, auto-replies, round 2, joins
│       └── service.ts       domain queries used by the API routes
└── .env.example             optional AI keys
```

## Documentation

- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**: system architecture, components, data model, request flows, API reference
- **[docs/AI.md](docs/AI.md)**: AI components in detail: models, prompts, structured outputs, grounding, fallbacks, and what is simulated

## Roadmap ideas

- Real auth, payments (token escrow) and dealer onboarding/verification
- "What others paid" price distribution per model and city
- Buyer reviews of dealers after delivery
- Notifications (pool unlocked, new offer, chat mention) via email / WhatsApp
- Postgres + a hosted deployment once it leaves demo mode

## Credits and disclaimer

Vehicle photos come from Wikimedia Commons under free licences; each photo's author and licence are listed on the in-app `/credits` page. All dealers, buyers, phone numbers and emails are fictional (emails use the reserved `.example` domain). Brand and model names are used only to describe real vehicles; this project is not affiliated with any manufacturer or dealer.
