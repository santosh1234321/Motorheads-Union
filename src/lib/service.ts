import { all, newId, one, run } from "./db";
import { analyzeQuote, benchmark, rupees, type Analysis, type Benchmark, type City, type Freebie, type LineItem, type Vehicle } from "./pricing";

export type Dealer = { id: string; name: string; city_id: string; area: string; vehicle_type: "car" | "bike"; brands: string[]; rating: number; deals_closed: number;
  email: string; address: string; hours: string; reply_hours: number;
};

/** A dealer can bid on a pool only for its own city, vehicle type and brands. */
export function dealerSells(d: Dealer, v: Pick<Vehicle, "type" | "brand">, cityId: string): boolean {
  return d.city_id === cityId && d.vehicle_type === v.type && d.brands.includes(v.brand);
}
type DealerRow = Omit<Dealer, "brands"> & { brands: string };
const toDealer = (r: DealerRow): Dealer => ({ ...r, brands: JSON.parse(r.brands) });

export type PoolRow = {
  id: string;
  vehicle_id: string;
  city_id: string;
  target_size: number;
  min_size: number;
  status: "forming" | "bidding" | "closed";
  buy_within_days: number;
  color_flexible: number;
  created_at: string;
};

export type PoolSummary = PoolRow & {
  vehicle: Vehicle;
  city: City;
  member_count: number;
  quote_count: number;
  best_true_cost: number | null;
  best_saving: number | null;
  list_on_road: number;
};

export function cities(): City[] {
  return all<City>("SELECT * FROM cities ORDER BY name");
}
export function vehicles(type?: string): Vehicle[] {
  return type ? all<Vehicle>("SELECT * FROM vehicles WHERE type = ? ORDER BY ex_showroom", type) : all<Vehicle>("SELECT * FROM vehicles ORDER BY type, ex_showroom");
}
export function dealers(cityId?: string): Dealer[] {
  const rows = cityId ? all<DealerRow>("SELECT * FROM dealers WHERE city_id = ? ORDER BY name", cityId) : all<DealerRow>("SELECT * FROM dealers ORDER BY city_id, name");
  return rows.map(toDealer);
}
export function dealer(id: string): Dealer | undefined {
  const r = one<DealerRow>("SELECT * FROM dealers WHERE id = ?", id);
  return r ? toDealer(r) : undefined;
}

export function listPools(filter: { city?: string; type?: string; vehicleIds?: string[] } = {}): PoolSummary[] {
  const vs = new Map(vehicles().map((v) => [v.id, v]));
  const cs = new Map(cities().map((c) => [c.id, c]));
  const rows = all<PoolRow & { member_count: number; quote_count: number }>(
    `SELECT p.*, (SELECT COUNT(*) FROM members m WHERE m.pool_id = p.id) AS member_count,
            (SELECT COUNT(*) FROM quotes q WHERE q.pool_id = p.id) AS quote_count
     FROM pools p ORDER BY p.status = 'bidding' DESC, member_count * 1.0 / p.target_size DESC`,
  );
  return rows
    .map((r) => {
      const vehicle = vs.get(r.vehicle_id)!;
      const city = cs.get(r.city_id)!;
      const bm = benchmark(vehicle, city);
      const quotes = r.quote_count ? poolQuotes(r.id, bm) : [];
      const best = quotes[0]?.analysis ?? null; // quotes are sorted by true cost
      return { ...r, vehicle, city, best_true_cost: best?.true_cost ?? null, best_saving: best?.saving_vs_list ?? null, list_on_road: bm.total };
    })
    .filter((p) => (!filter.city || p.city_id === filter.city) && (!filter.type || p.vehicle.type === filter.type) && (!filter.vehicleIds || filter.vehicleIds.includes(p.vehicle_id)));
}

type QuoteRow = {
  id: string;
  pool_id: string;
  dealer_id: string;
  round: number;
  raw_text: string | null;
  line_items: string;
  freebies: string;
  waiting_weeks: number | null;
  notes: string | null;
  parsed_by: string;
  created_at: string;
};

export type RankedQuote = Omit<QuoteRow, "line_items" | "freebies"> & {
  line_items: LineItem[];
  freebies: Freebie[];
  dealer: Dealer;
  analysis: Analysis;
  rank: number;
  opt_ins: number;
};

function poolQuotes(poolId: string, bm: Benchmark): RankedQuote[] {
  const rows = all<QuoteRow>("SELECT * FROM quotes WHERE pool_id = ? ORDER BY created_at", poolId);
  const optIns = new Map(all<{ q: string; n: number }>("SELECT opted_quote_id AS q, COUNT(*) AS n FROM members WHERE pool_id = ? AND opted_quote_id IS NOT NULL GROUP BY opted_quote_id", poolId).map((r) => [r.q, r.n]));
  // Only the latest quote per dealer counts (dealers can revise in later rounds).
  const latest = new Map<string, QuoteRow>();
  for (const r of rows) latest.set(r.dealer_id, r);
  return [...latest.values()]
    .map((r) => {
      const line_items = JSON.parse(r.line_items) as LineItem[];
      const freebies = JSON.parse(r.freebies) as Freebie[];
      return { ...r, line_items, freebies, dealer: dealer(r.dealer_id)!, analysis: analyzeQuote(line_items, freebies, bm), rank: 0, opt_ins: optIns.get(r.id) ?? 0 };
    })
    .sort((a, b) => a.analysis.true_cost - b.analysis.true_cost)
    .map((q, i) => ({ ...q, rank: i + 1 }));
}

export type Intent = "exploring" | "serious" | "ready";
export type Member = { id: string; pool_id: string; name: string; token_paid: number; finance_ready: number; opted_quote_id: string | null; joined_at: string; intent: Intent; user_key: string | null; trade_in: number };

export function poolDetail(id: string) {
  const p = one<PoolRow>("SELECT * FROM pools WHERE id = ?", id);
  if (!p) return null;
  const vehicle = one<Vehicle>("SELECT * FROM vehicles WHERE id = ?", p.vehicle_id)!;
  const city = one<City>("SELECT * FROM cities WHERE id = ?", p.city_id)!;
  const bm = benchmark(vehicle, city);
  const members = all<Member>("SELECT * FROM members WHERE pool_id = ? ORDER BY joined_at", id);
  const quotes = poolQuotes(id, bm);
  const eligibleDealers = dealers(p.city_id).filter((d) => dealerSells(d, vehicle, p.city_id));
  // Commitment score: how believable the pool size is to a dealer.
  const committed = members.filter((m) => m.token_paid).length;
  const commitment = members.length ? Math.round(((committed + members.filter((m) => m.finance_ready).length * 0.5) / (members.length * 1.5)) * 100) : 0;
  const intents = { exploring: 0, serious: 0, ready: 0 };
  members.forEach((m) => intents[m.intent]++);
  const trade_ins = members.filter((m) => m.trade_in).length;
  const posts = one<{ n: number }>("SELECT COUNT(*) AS n FROM forum_posts WHERE pool_id = ? AND kind = 'post' AND created_at <= datetime('now')", id)!.n;
  return { ...p, vehicle, city, benchmark: bm, members, quotes, eligible_dealers: eligibleDealers, committed, commitment, intents, trade_ins, posts, bookings: bookingDays(id) };
}
export type PoolDetail = NonNullable<ReturnType<typeof poolDetail>>;

/** Plain-text summary of a pool's offers, used as grounding for the LLM. */
export function offersContext(p: PoolDetail): string {
  const lines = [
    `Vehicle: ${p.vehicle.brand} ${p.vehicle.model} ${p.vehicle.variant} (${p.vehicle.type}) in ${p.city.name}`,
    `Pool: ${p.members.length}/${p.target_size} buyers, ${p.committed} paid token. Status: ${p.status}.`,
    `Benchmark on-road (no discount, no padding): ${rupees(p.benchmark.total)} = ex-showroom ${rupees(p.benchmark.ex_showroom)} + RTO ${rupees(p.benchmark.rto)} + insurance ~${rupees(p.benchmark.insurance)} + TCS ${rupees(p.benchmark.tcs)} + other ${rupees(p.benchmark.fastag + p.benchmark.registration)}`,
    "",
  ];
  for (const q of p.quotes) {
    lines.push(`#${q.rank} ${q.dealer.name} (${q.dealer.area}, rating ${q.dealer.rating}) | payable ${rupees(q.analysis.payable)} | true cost ${rupees(q.analysis.true_cost)} | avoidable ${rupees(q.analysis.avoidable)} | waiting ${q.waiting_weeks ?? "?"} weeks`);
    for (const li of q.line_items) lines.push(`   - ${li.label}: ${rupees(li.amount)} [${li.category}]`);
    for (const f of q.freebies) lines.push(`   - FREE ${f.item} (~${rupees(f.value)})`);
    for (const fl of q.analysis.flags) lines.push(`   ! ${fl.title}`);
  }
  if (!p.quotes.length) lines.push("No dealer quotes yet.");
  return lines.join("\n");
}

// ---------------------------------------------------------------- buyer <-> dealer messages

export type Message = {
  id: string;
  pool_id: string;
  dealer_id: string;
  member_id: string;
  sender: "buyer" | "dealer";
  kind: "message" | "callback" | "test_drive";
  body: string;
  meta: { phone?: string; date?: string } | null;
  read_by_dealer: number;
  read_by_buyer: number;
  created_at: string;
};
type MessageRow = Omit<Message, "meta"> & { meta: string | null };
const toMessage = (r: MessageRow): Message => ({ ...r, meta: r.meta ? JSON.parse(r.meta) : null });

export function thread(poolId: string, dealerId: string, memberId: string): Message[] {
  return all<MessageRow>("SELECT * FROM messages WHERE pool_id = ? AND dealer_id = ? AND member_id = ? AND created_at <= datetime('now') ORDER BY created_at, rowid", poolId, dealerId, memberId).map(toMessage);
}

/** One row per conversation for a dealer, newest first. */
export function dealerInbox(dealerId: string) {
  return all<{ pool_id: string; member_id: string; member_name: string; vehicle: string; last_body: string; last_kind: string; last_at: string; unread: number }>(
    `SELECT m.pool_id, m.member_id, mem.name AS member_name, v.brand || ' ' || v.model AS vehicle,
            (SELECT body FROM messages x WHERE x.pool_id = m.pool_id AND x.member_id = m.member_id AND x.dealer_id = m.dealer_id AND x.created_at <= datetime('now') ORDER BY created_at DESC, rowid DESC LIMIT 1) AS last_body,
            (SELECT kind FROM messages x WHERE x.pool_id = m.pool_id AND x.member_id = m.member_id AND x.dealer_id = m.dealer_id AND x.created_at <= datetime('now') ORDER BY created_at DESC, rowid DESC LIMIT 1) AS last_kind,
            MAX(m.created_at) AS last_at,
            SUM(CASE WHEN m.sender = 'buyer' AND m.read_by_dealer = 0 THEN 1 ELSE 0 END) AS unread
     FROM messages m JOIN members mem ON mem.id = m.member_id JOIN pools p ON p.id = m.pool_id JOIN vehicles v ON v.id = p.vehicle_id
     WHERE m.dealer_id = ? AND m.created_at <= datetime('now') GROUP BY m.pool_id, m.member_id ORDER BY last_at DESC`,
    dealerId,
  );
}

/** Unread dealer replies per dealer, for one buyer in one pool. */
export function buyerUnread(poolId: string, memberId: string): Record<string, number> {
  return Object.fromEntries(
    all<{ dealer_id: string; n: number }>("SELECT dealer_id, COUNT(*) AS n FROM messages WHERE pool_id = ? AND member_id = ? AND sender = 'dealer' AND read_by_buyer = 0 AND created_at <= datetime('now') GROUP BY dealer_id", poolId, memberId).map((r) => [r.dealer_id, r.n]),
  );
}

// ---------------------------------------------------------------- pool group chat

export type ForumPost = {
  id: string; pool_id: string; member_id: string | null; kind: "post" | "system"; body: string; created_at: string;
  name: string | null; intent: Intent | null; also_in: string[];
};

/** Other pools the same person is in, shown next to their name so people see who is comparing options. */
function alsoIn(userKey: string | null, poolId: string): string[] {
  if (!userKey) return [];
  return all<{ label: string }>(
    `SELECT v.brand || ' ' || v.model AS label FROM members m JOIN pools p ON p.id = m.pool_id JOIN vehicles v ON v.id = p.vehicle_id
     WHERE m.user_key = ? AND m.pool_id != ?`, userKey, poolId,
  ).map((r) => r.label);
}

export function forum(poolId: string): ForumPost[] {
  const rows = all<Omit<ForumPost, "also_in"> & { user_key: string | null }>(
    `SELECT f.*, m.name, m.intent, m.user_key FROM forum_posts f LEFT JOIN members m ON m.id = f.member_id
     WHERE f.pool_id = ? AND f.created_at <= datetime('now') ORDER BY f.created_at, f.rowid`, poolId,
  );
  return rows.map(({ user_key, ...r }) => ({ ...r, also_in: alsoIn(user_key, poolId) }));
}

export function systemPost(poolId: string, body: string) {
  run("INSERT INTO forum_posts (id, pool_id, member_id, kind, body) VALUES (?,?,NULL,'system',?)", newId("f"), poolId, body);
}

/** Every pool one person is in, for the My pools page. */
export function myPools(userKey: string) {
  const mine = all<Member>("SELECT * FROM members WHERE user_key = ? ORDER BY joined_at DESC", userKey);
  return mine.flatMap((m) => {
    const p = poolDetail(m.pool_id);
    if (!p) return [];
    const best = p.quotes[0];
    return [{
      member: m, pool_id: p.id, vehicle: p.vehicle, city: p.city.name, status: p.status, members: p.members.length,
      min_size: p.min_size, target_size: p.target_size, intents: p.intents, list_on_road: p.benchmark.total,
      best: best ? { dealer: best.dealer.name, true_cost: best.analysis.true_cost, saving: best.analysis.saving_vs_list, waiting_weeks: best.waiting_weeks } : null,
      quotes: p.quotes.length, posts: forum(p.id).filter((f) => f.kind === "post").length,
    }];
  });
}

// ---------------------------------------------------------------- book together

export type BookingDay = { id: string; day: string; dealer_id: string | null; dealer_name: string | null; proposed_by_name: string | null; going: { id: string; name: string; intent: Intent }[] };

export function bookingDays(poolId: string): BookingDay[] {
  const days = all<Omit<BookingDay, "going">>(
    `SELECT b.id, b.day, b.dealer_id, d.name AS dealer_name, m.name AS proposed_by_name FROM booking_days b
     LEFT JOIN dealers d ON d.id = b.dealer_id LEFT JOIN members m ON m.id = b.proposed_by WHERE b.pool_id = ? ORDER BY b.day`, poolId,
  );
  return days.map((b) => ({
    ...b,
    going: all<{ id: string; name: string; intent: Intent }>("SELECT m.id, m.name, m.intent FROM booking_rsvps r JOIN members m ON m.id = r.member_id WHERE r.booking_id = ?", b.id),
  }));
}
