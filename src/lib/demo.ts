// Demo-mode simulations: everything here fakes what real users, dealers or an LLM would do,
// using the actual pool data so the numbers stay consistent.
import { newId, one, run } from "./db";
import { benchmark, lakh, rupees, type LineItem } from "./pricing";
import { renderQuoteText } from "./seed";
import { type PoolDetail, type RankedQuote, poolDetail, systemPost } from "./service";

const has = (q: string, ...words: string[]) => words.some((w) => q.includes(w));

// ---------------------------------------------------------------- deal advisor

/** Picks an answer shape from the question's intent and fills it from the live offers. */
export function advisorAnswer(p: PoolDetail, question: string): string {
  const q = question.toLowerCase();
  const quotes = p.quotes;
  if (!quotes.length) return `No dealer has quoted yet. Dealers are invited once ${p.min_size} buyers join (${p.members.length} so far).`;
  const best = quotes[0];
  const named = quotes.find((x) => q.includes(x.dealer.name.toLowerCase().split(" ")[0]));
  const byWait = [...quotes].sort((a, b) => (a.waiting_weeks ?? 99) - (b.waiting_weeks ?? 99));
  const padded = [...quotes].sort((a, b) => b.analysis.avoidable - a.analysis.avoidable);

  if (named && !has(q, "which", "should")) return dealerBreakdown(named, p);

  if (has(q, "push back", "negotiat", "padding", "avoid", "hidden", "extra charge", "remove")) {
    const lines = padded.filter((x) => x.analysis.avoidable > 0).map((x) =>
      `• ${x.dealer.name}: ${rupees(x.analysis.avoidable)}. ${x.analysis.flags.filter((f) => f.avoidable).map((f) => f.title.replace(/:.*/, "")).join(", ")}`,
    );
    if (!lines.length) return `Good news: none of the ${quotes.length} quotes has obvious padding. Focus on the discount and delivery time instead.`;
    return [
      "Here's what you can push back on:",
      ...lines,
      "",
      `Try saying: "We'd like the on-road price without handling charges and with insurance at market rate. The group is ready to book this week if you can match ${lakh(best.analysis.true_cost)}."`,
    ].join("\n");
  }

  if (has(q, "fast", "deliver", "wait", "soon", "quick")) {
    const f = byWait[0];
    return `${f.dealer.name} is quickest at ${f.waiting_weeks} weeks${f.id === best.id ? ", and it's also the cheapest, so it's an easy pick" : `, but it costs ${rupees(f.analysis.true_cost - best.analysis.true_cost)} more than ${best.dealer.name} (${best.waiting_weeks} weeks)`}. ${byWait.map((x) => `${x.dealer.name}: ${x.waiting_weeks}w`).join(" · ")}`;
  }

  if (has(q, "insurance")) {
    return [
      `A fair first-year insurance premium for this ${p.vehicle.type} is about ${rupees(p.benchmark.insurance)}.`,
      ...quotes.map((x) => {
        const ins = x.line_items.filter((l) => l.category === "insurance").reduce((s, l) => s + l.amount, 0);
        const d = ins - p.benchmark.insurance;
        return `• ${x.dealer.name}: ${rupees(ins)} ${d > p.benchmark.insurance * 0.1 ? `(${rupees(d)} above market ⚠)` : "(fair)"}`;
      }),
      "You can buy insurance from any insurer and hand the dealer the policy; they can't refuse delivery for that.",
    ].join("\n");
  }

  if (has(q, "loan", "emi", "finance")) {
    const principal = best.analysis.payable * 0.8;
    const r = 0.09 / 12, n = 60;
    const emi = (principal * r) / (1 - Math.pow(1 + r, -n));
    return `On ${best.dealer.name}'s offer, with 20% down (${rupees(best.analysis.payable * 0.2)}) and a 5-year loan at ~9%, your EMI would be about ${rupees(emi)}/month. Ask the dealer for their bank tie-ups, but compare with your own bank: dealer finance often carries a processing fee.`;
  }

  if (has(q, "tcs", "tax")) {
    return `TCS (tax collected at source) is 1% on vehicles above ₹10 lakh${best.analysis.tcs ? `, ${rupees(best.analysis.tcs)} here` : ". This one is below that, so there's none"}. It's not an extra cost: it shows up in your Form 26AS and is adjusted against your income tax, or refunded.`;
  }

  if (has(q, "why", "expensive", "differ", "compare", "more than")) {
    const worst = quotes[quotes.length - 1];
    if (worst.id === best.id) return dealerBreakdown(best, p);
    const cat = (x: RankedQuote, c: string) => x.line_items.filter((l) => l.category === c).reduce((s, l) => s + l.amount, 0);
    const rows = [
      ["Discount", cat(worst, "discount") - cat(best, "discount")],
      ["Insurance", cat(worst, "insurance") - cat(best, "insurance")],
      ["Handling", cat(worst, "handling") - cat(best, "handling")],
      ["Accessories", cat(worst, "accessories") - cat(best, "accessories")],
      ["Extended warranty", cat(worst, "extended_warranty") - cat(best, "extended_warranty")],
      ["Freebies", -(worst.analysis.freebie_value - best.analysis.freebie_value)],
    ].filter(([, d]) => Math.abs(d as number) > 0);
    return [
      `${worst.dealer.name} comes out ${rupees(worst.analysis.true_cost - best.analysis.true_cost)} dearer than ${best.dealer.name}. The gap comes from:`,
      ...rows.map(([k, d]) => `• ${k}: ${(d as number) > 0 ? "+" : "−"}${rupees(Math.abs(d as number))}`),
      "Ex-showroom and road tax are identical: the difference is all negotiable items.",
    ].join("\n");
  }

  // Default: a recommendation.
  const alt = quotes.find((x) => x.id !== best.id && (x.waiting_weeks ?? 99) < (best.waiting_weeks ?? 99));
  return [
    `My pick: ${best.dealer.name} (★ ${best.dealer.rating}). True cost ${lakh(best.analysis.true_cost)}, saving ${rupees(best.analysis.saving_vs_list)} against the list on-road price${best.analysis.avoidable ? `, and another ${rupees(best.analysis.avoidable)} if you remove the flagged items` : " with no padding to fight over"}.`,
    alt ? `If you need the ${p.vehicle.type} sooner, ${alt.dealer.name} delivers in ${alt.waiting_weeks} weeks for ${rupees(alt.analysis.true_cost - best.analysis.true_cost)} more.` : "",
    `${best.opt_ins ? `${best.opt_ins} buyer${best.opt_ins > 1 ? "s have" : " has"} already picked this offer. ` : ""}Tip: draft a round-2 counter-offer below. Dealers usually sharpen their price once they see they're not leading.`,
  ].filter(Boolean).join("\n\n");
}

function dealerBreakdown(x: RankedQuote, p: PoolDetail): string {
  return [
    `${x.dealer.name} is ranked #${x.rank} of ${p.quotes.length}: they ask ${rupees(x.analysis.payable)}, true cost ${rupees(x.analysis.true_cost)}.`,
    x.analysis.flags.length ? `Watch out for: ${x.analysis.flags.map((f) => f.title).join("; ")}.` : "The quote is clean: no padding found.",
    `Delivery in ${x.waiting_weeks ?? "?"} weeks; showroom at ${x.dealer.area}, rated ★ ${x.dealer.rating}.`,
  ].join("\n");
}

// ---------------------------------------------------------------- dealer auto-replies

/** What a helpful dealer would write back; inserted a few seconds in the future so it "arrives" later. */
export function dealerAutoReply(kind: string, body: string, meta: { phone?: string; date?: string } | null, vehicle: string): string {
  const b = body.toLowerCase();
  if (kind === "callback") return `Thanks! Our sales advisor Rahul will call you on ${meta?.phone ?? "your number"} within the next hour to go over the ${vehicle} offer.`;
  if (kind === "test_drive") {
    const d = meta?.date ? new Date(meta.date).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" }) : "your chosen day";
    return `Test drive confirmed for ${d} at 11:00 am. Please bring your driving licence. We can also bring the ${vehicle} to your home if that's easier.`;
  }
  if (has(b, "colour", "color", "black", "white", "red", "blue", "grey", "stock"))
    return `We have most colours in stock for the group. If a shade runs short, the next allocation lands in about 2 weeks; we'll prioritise pool members.`;
  if (has(b, "discount", "price", "best", "lower", "cheaper", "beat"))
    return `This is already our group rate, but if the whole pool books with us this week we can add free accessories worth ₹5,000 and waive handling charges.`;
  if (has(b, "insurance")) return `Sure, you can bring your own insurance policy. We'll remove our insurance line and send a revised quote.`;
  if (has(b, "loan", "emi", "finance")) return `We have tie-ups with HDFC, SBI and ICICI at around 8.9-9.5%. Share your city and income type and we'll get you a pre-approval today.`;
  if (has(b, "exchange", "old car", "old bike", "trade")) return `Yes, we do exchanges. Bring your old vehicle for a free evaluation; the exchange bonus is on top of the group discount.`;
  if (has(b, "deliver", "when", "wait")) return `Delivery is about 3-4 weeks from booking for the pool. Registration and number plates are handled by us.`;
  return `Thanks for reaching out! Happy to help with the ${vehicle}. You can visit the showroom any day this week, or tell us a time and we'll call you.`;
}

// ---------------------------------------------------------------- negotiation round 2

/** Dealers that aren't leading respond to the counter-offer: padding goes, discounts deepen, one overtakes the leader. */
export function simulateRound2(poolId: string) {
  const p = poolDetail(poolId);
  if (!p || p.quotes.length < 2) return { changes: [] as string[] };
  const leader = p.quotes[0];
  const bm = benchmark(p.vehicle, p.city);
  const challengers = p.quotes.slice(1, 3);
  const changes: string[] = [];
  challengers.forEach((q, i) => {
    let items: LineItem[] = q.line_items
      .filter((l) => l.category !== "handling" && !(l.category === "accessories" && l.mandatory_claimed))
      .map((l) => (l.category === "insurance" ? { ...l, amount: Math.round(bm.insurance * 1.03) } : l));
    const cost = (its: LineItem[]) => its.reduce((s, l) => s + l.amount, 0) - q.analysis.tcs - q.analysis.freebie_value;
    // The first challenger undercuts the leader; the second gets within a whisker.
    const target = leader.analysis.true_cost - (i === 0 ? Math.round(bm.ex_showroom * 0.006 / 500) * 500 + 1000 : -Math.round(bm.ex_showroom * 0.002));
    const extra = Math.max(0, Math.round((cost(items) - target) / 500) * 500);
    items = items.map((l) => (l.category === "discount" ? { ...l, label: "Group deal discount (round 2)", amount: l.amount - extra } : l));
    const before = q.analysis.true_cost;
    const after = cost(items);
    run(
      "INSERT INTO quotes (id, pool_id, dealer_id, round, raw_text, line_items, freebies, waiting_weeks, notes, parsed_by) VALUES (?,?,?,?,?,?,?,?,?,?)",
      newId("q"), poolId, q.dealer_id, q.round + 1, renderQuoteText(q.dealer.name, p.vehicle, items, q.freebies, q.waiting_weeks ?? 3),
      JSON.stringify(items), JSON.stringify(q.freebies), q.waiting_weeks, "Revised after the group's counter-offer", "demo",
    );
    systemPost(poolId, `${q.dealer.name} revised their offer after the group's counter: now ${lakh(after)} (was ${lakh(before)}).`);
    changes.push(`${q.dealer.name} cut ${rupees(before - after)} → ${lakh(after)}${after < leader.analysis.true_cost ? " and takes the lead!" : ""}`);
  });
  return { changes };
}

// ---------------------------------------------------------------- simulated buyers

const NAMES = ["Ishaan M.", "Zoya K.", "Dev P.", "Ritika S.", "Kabir N.", "Anjali V.", "Farhan Q.", "Sanya G.", "Tejas B.", "Nandini R."];

export function simulateJoins(poolId: string, count: number) {
  const pool = one<{ min_size: number; status: string }>("SELECT min_size, status FROM pools WHERE id = ?", poolId);
  if (!pool) return null;
  for (let i = 0; i < count; i++) {
    run("INSERT INTO members (id, pool_id, name, token_paid, finance_ready) VALUES (?,?,?,?,?)", newId("m"), poolId, NAMES[Math.floor(Math.random() * NAMES.length)], 1, i % 2);
  }
  const { n } = one<{ n: number }>("SELECT COUNT(*) AS n FROM members WHERE pool_id = ?", poolId)!;
  systemPost(poolId, `${count} new buyer${count > 1 ? "s" : ""} joined the pool.`);
  const unlocked = pool.status === "forming" && n >= pool.min_size;
  if (unlocked) {
    run("UPDATE pools SET status = 'bidding' WHERE id = ?", poolId);
    seedQuotesFor(poolId);
    systemPost(poolId, `Pool reached ${pool.min_size} buyers! Dealers have sent their first quotes.`);
  }
  return { members: n, unlocked };
}

/** When a pool unlocks in the demo, the eligible dealers respond with first-round quotes. */
export function seedQuotesFor(poolId: string) {
  const p = poolDetail(poolId);
  if (!p) return;
  const bm = benchmark(p.vehicle, p.city);
  const car = p.vehicle.type === "car";
  p.eligible_dealers.forEach((d, i) => {
    const disc = [0.03, 0.045, 0.02, 0.035][i % 4] * Math.min(1, p.members.length / p.target_size);
    const items: LineItem[] = [
      { label: "Ex-showroom price", amount: bm.ex_showroom, category: "ex_showroom" },
      { label: `RTO / road tax (${p.city.state})`, amount: bm.rto, category: "rto" },
      { label: "Insurance", amount: Math.round(bm.insurance * [1, 1.3, 1.1, 1.2][i % 4]), category: "insurance" },
      ...(bm.tcs ? [{ label: "TCS @1%", amount: bm.tcs, category: "tcs" as const }] : []),
      ...(bm.fastag ? [{ label: "FASTag", amount: bm.fastag, category: "fastag" as const }] : []),
      { label: "HSRP + registration", amount: bm.registration, category: "registration" },
      ...(i % 2 === 1 ? [{ label: "Handling & logistics", amount: car ? 12000 : 1500, category: "handling" as const }] : []),
      { label: "Group deal discount", amount: -Math.round((bm.ex_showroom * disc) / 500) * 500, category: "discount" },
    ];
    const wait = car ? 2 + (i % 3) : 1 + (i % 2);
    run(
      "INSERT INTO quotes (id, pool_id, dealer_id, round, raw_text, line_items, freebies, waiting_weeks, notes, parsed_by) VALUES (?,?,?,?,?,?,?,?,?,?)",
      newId("q"), poolId, d.id, 1, renderQuoteText(d.name, p.vehicle, items, [], wait), JSON.stringify(items), "[]", wait, null, "demo",
    );
  });
}

// ---------------------------------------------------------------- group chat replies

/** Another pool member answers a post a few seconds later, so the chat feels alive in the demo. */
export function simulatedForumReply(poolId: string, authorId: string, body: string) {
  const other = one<{ id: string; intent: string }>(
    "SELECT id, intent FROM members WHERE pool_id = ? AND id != ? ORDER BY CASE intent WHEN 'ready' THEN 0 WHEN 'serious' THEN 1 ELSE 2 END, random() LIMIT 1", poolId, authorId,
  );
  if (!other) return;
  const b = body.toLowerCase();
  const reply = has(b, "book", "buy", "purchase", "ready", "this week", "together")
    ? "I'm in for booking together. If we tell the top dealer we have 5+ ready buyers in the same week, they'll usually throw in something extra. Shall we aim for Saturday?"
    : has(b, "test", "drive", "ride")
      ? "Did mine at the showroom on Saturday. Book a slot through Contact dealer; they confirm quickly."
      : has(b, "colour", "color")
        ? "Most dealers said popular colours land in about 2 weeks. If you're colour-flexible you'll get delivery faster."
        : has(b, "loan", "emi", "finance")
          ? "My bank gave a better rate than the dealer's tie-up. Worth checking yours before booking."
          : has(b, "other pool", "compare", "vs", "or the", "between")
            ? "I'm in two pools too. Waiting for round 2 on both before deciding. 'My pools' shows them side by side."
            : "Agreed! Let's keep this thread updated so the serious buyers can move together.";
  run(
    "INSERT INTO forum_posts (id, pool_id, member_id, kind, body, created_at) VALUES (?,?,?,'post',?, datetime('now', '+6 seconds'))",
    newId("f"), poolId, other.id, reply,
  );
}

// ---------------------------------------------------------------- group chat summary

const TOPICS: [string, RegExp][] = [
  ["price and round-2 offers", /price|offer|round|quote|discount|₹|lakh|\bL\b/i],
  ["insurance", /insurance|insurer/i],
  ["delivery and waiting time", /deliver|waiting|stock|week/i],
  ["a group booking day", /book|saturday|sunday|day|walk in/i],
  ["trade-ins / exchange", /exchange|trade|old (car|bike)/i],
  ["loans and EMI", /loan|emi|finance/i],
  ["colours and variants", /colou?r|variant|white|black|red/i],
];

/** Offline stand-in for the LLM summary: counts, keyword topics and the latest unanswered questions. */
export function chatSummaryRules(p: PoolDetail, posts: { body: string; intent: string | null }[]) {
  const said = posts.map((x) => x.body).join("\n");
  const topics = TOPICS.filter(([, re]) => re.test(said)).map(([t]) => t);
  const best = p.quotes[0];
  const summary = posts.length
    ? `${posts.length} messages so far. ${p.intents.ready} of ${p.members.length} buyers say they're ready to book and ${p.intents.serious} are serious.${topics.length ? ` Most talk is about ${topics.slice(0, 3).join(", ")}.` : ""}`
    : "No one has posted yet. Say hello and where you stand.";
  const decisions: string[] = [];
  if (best) decisions.push(`Current best offer: ${lakh(best.analysis.true_cost)} true cost from ${best.dealer.name}.`);
  if (p.bookings[0]) decisions.push(`${p.bookings[0].going.length} buyers plan to book together on ${new Date(p.bookings[0].day).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}.`);
  if (/wait|round.?2|round 2/i.test(said)) decisions.push("Several buyers want to see round-2 prices before committing.");
  const open_questions = posts.flatMap((x) => x.body.match(/[^.!?]*\?/g) ?? []).map((q) => q.trim()).filter(Boolean).slice(-3);
  return { summary, decisions, open_questions };
}
