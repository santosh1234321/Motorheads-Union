"use client";

import { useState } from "react";
import { Thread } from "@/components/ContactPanel";
import { Card, SourceTag, StatusBadge, btnCls, btnGhostCls, inputCls, lakh, post, rupees, useApi } from "@/components/ui";
import { VehiclePhoto } from "@/components/VehiclePhoto";
import { CATEGORIES, analyzeQuote, benchmark, type Analysis, type City, type Freebie, type LineItem } from "@/lib/pricing";
import type { Dealer, PoolSummary } from "@/lib/service";

type DealerPool = PoolSummary & { commitment: number; best: number | null; ready: number; trade_ins: number; booking_day: { day: string; going: number } | null; my_quote: { rank: number; true_cost: number; round: number; flags: number } | null };
type InboxRow = { pool_id: string; member_id: string; member_name: string; vehicle: string; last_body: string; last_kind: string; last_at: string; unread: number };
type Preview = { items: LineItem[]; freebies: Freebie[]; waiting_weeks: number | null; analysis: Analysis; source: string; ai_error?: string };

const inr = (n: number) => n.toLocaleString("en-IN");

/** A realistically messy WhatsApp-style quotation, so the parser has something to chew on. */
function sampleQuote(p: PoolSummary, dealerName: string): string {
  const bm = benchmark(p.vehicle, p.city);
  const car = p.vehicle.type === "car";
  const lines = [
    `Dear Sir, greetings from ${dealerName}!`,
    `Pls find best quotation for ${p.vehicle.brand} ${p.vehicle.model} ${p.vehicle.variant} for your group of ${p.member_count} customers`,
    ``,
    `Ex showroom price - Rs ${inr(bm.ex_showroom)}/-`,
    `RTO (road tax + regn) - Rs ${inr(bm.rto + bm.registration)}`,
    `Insurance zero dep - Rs ${inr(Math.round(bm.insurance * 1.28))}`,
  ];
  if (bm.tcs) lines.push(`TCS 1% - Rs ${inr(bm.tcs)}`);
  if (car) lines.push(`Fastag - Rs 600`);
  lines.push(
    `Handling/logistics charges - Rs ${inr(car ? 15000 : 2500)}`,
    `Accessories pkg (compulsory) - Rs ${inr(car ? 24500 : 4500)}`,
    `Less: special group discount Rs ${inr(Math.round((bm.ex_showroom * 0.045) / 500) * 500)}`,
    `Free floor mats worth Rs ${car ? "1,200" : "800"}`,
    ``,
    `Delivery in 3-4 weeks. Offer valid till Sunday only!!`,
  );
  return lines.join("\n");
}

export default function DealerPortal() {
  const { data: meta } = useApi<{ cities: City[] }>("/api/meta");
  const [city, setCity] = useState("mumbai");
  const { data: dealers } = useApi<Dealer[]>(`/api/dealers?city=${city}`);
  const [dealerId, setDealerId] = useState<string | null>(null);
  const { data: dash, reload } = useApi<{ dealer: Dealer; pools: DealerPool[] }>(dealerId ? `/api/dealers/${dealerId}` : null);
  const [quoting, setQuoting] = useState<DealerPool | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const { data: inbox, reload: reloadInbox } = useApi<InboxRow[]>(dealerId ? `/api/dealers/${dealerId}/inbox` : null);
  const [openThread, setOpenThread] = useState<InboxRow | null>(null);

  if (!dealerId || !dash || dash.dealer.id !== dealerId)
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <h1 className="text-3xl font-bold">Dealer portal</h1>
        <p className="mt-1 text-slate-600">Demo sign-in: choose a (fictional) dealership to act as.</p>
        <div className="mt-6 flex flex-wrap gap-2">
          {meta?.cities.map((c) => (
            <button key={c.id} onClick={() => setCity(c.id)} className={`rounded-full px-4 py-1.5 text-sm font-medium ${city === c.id ? "bg-slate-900 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}>
              {c.name}
            </button>
          ))}
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {dealers?.map((d) => (
            <button key={d.id} onClick={() => setDealerId(d.id)} className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-orange-300 hover:shadow-md">
              <p className="font-semibold">{d.name}</p>
              <p className="text-sm text-slate-500">
                {d.vehicle_type === "car" ? "Cars" : "Bikes"} · {d.area} · ★ {d.rating} · {d.deals_closed} deals
              </p>
              <p className="mt-2 text-xs text-slate-600">{d.brands.join(", ")}</p>
            </button>
          ))}
        </div>
      </div>
    );

  const d = dash.dealer;
  const bidding = dash.pools.filter((p) => p.status === "bidding");
  const buyers = bidding.reduce((s, p) => s + p.member_count, 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-orange-700">Dealer portal</p>
          <h1 className="text-3xl font-bold">{d.name}</h1>
          <p className="text-slate-600">
            {d.area} · authorised {d.vehicle_type} dealer for {d.brands.join(", ")}
          </p>
        </div>
        <button className={btnGhostCls} onClick={() => { setDealerId(null); setQuoting(null); setBanner(null); setOpenThread(null); }}>Switch dealer</button>
      </div>
      {banner && <p className="mt-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{banner}</p>}

      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card><p className="text-xs uppercase text-slate-500">Pools open for quotes</p><p className="text-2xl font-bold">{bidding.length}</p></Card>
        <Card><p className="text-xs uppercase text-slate-500">Ready buyers</p><p className="text-2xl font-bold">{buyers}</p></Card>
        <Card><p className="text-xs uppercase text-slate-500">Pools forming</p><p className="text-2xl font-bold">{dash.pools.length - bidding.length}</p></Card>
        <Card><p className="text-xs uppercase text-slate-500">Unread messages</p><p className="text-2xl font-bold text-orange-600">{inbox?.reduce((s, t) => s + t.unread, 0) ?? 0}</p></Card>
      </div>

      <Card className="mt-6">
        <h2 className="font-semibold">Buyer messages</h2>
        {!inbox?.length && <p className="mt-2 text-sm text-slate-500">No buyer messages yet.</p>}
        {!!inbox?.length && (
          <div className="mt-3 grid gap-4 lg:grid-cols-[300px_1fr]">
            <ul className="max-h-96 space-y-1 overflow-y-auto">
              {inbox.map((t) => (
                <li key={t.pool_id + t.member_id}>
                  <button
                    onClick={() => setOpenThread(t)}
                    className={`w-full rounded-lg px-3 py-2 text-left text-sm ${openThread?.member_id === t.member_id && openThread.pool_id === t.pool_id ? "bg-orange-50 ring-1 ring-orange-200" : "hover:bg-slate-50"}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{t.member_name}</span>
                      {t.unread > 0 && <span className="rounded-full bg-orange-600 px-1.5 text-[10px] font-semibold text-white">{t.unread}</span>}
                    </div>
                    <p className="text-xs text-slate-500">{t.vehicle}{t.last_kind !== "message" ? (t.last_kind === "callback" ? " · 📞 callback" : " · 🗓 test drive") : ""}</p>
                    <p className="truncate text-xs text-slate-600">{t.last_body}</p>
                  </button>
                </li>
              ))}
            </ul>
            <div className="h-96">
              {openThread ? (
                <Thread key={openThread.pool_id + openThread.member_id} poolId={openThread.pool_id} dealerId={d.id} memberId={openThread.member_id} as="dealer" onSent={reloadInbox} />
              ) : (
                <p className="flex h-full items-center justify-center rounded-xl bg-slate-50 text-sm text-slate-500">Pick a conversation</p>
              )}
            </div>
          </div>
        )}
      </Card>

      <Card className="mt-6 overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Pool</th>
              <th className="px-4 py-3">Buyers</th>
              <th className="px-4 py-3">Commitment</th>
              <th className="px-4 py-3">Best offer</th>
              <th className="px-4 py-3">Your quote</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {dash.pools.map((p) => (
              <tr key={p.id} className="border-t border-slate-100">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <VehiclePhoto vehicle={p.vehicle} rounded="rounded-md" className="h-9 w-14 shrink-0" />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{p.vehicle.brand} {p.vehicle.model}</span>
                        <StatusBadge status={p.status} />
                      </div>
                      <p className="text-xs text-slate-500">{p.vehicle.variant}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {p.member_count} <span className="text-xs text-slate-400">/ {p.target_size} pref.</span>
                  <p className="text-xs text-slate-500">{p.ready} ready · {p.trade_ins} trade-ins</p>
                  {p.booking_day && <p className="mt-0.5 text-xs font-semibold text-emerald-700">{p.booking_day.going} booking here {new Date(p.booking_day.day).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}</p>}
                </td>
                <td className="px-4 py-3 tabular-nums">{p.commitment}/100</td>
                <td className="px-4 py-3 tabular-nums">{p.best ? lakh(p.best) : "-"}</td>
                <td className="px-4 py-3">
                  {p.my_quote ? (
                    <span className={p.my_quote.rank === 1 ? "font-semibold text-emerald-700" : "text-slate-700"}>
                      #{p.my_quote.rank} · {lakh(p.my_quote.true_cost)} <span className="text-xs text-slate-400">(round {p.my_quote.round})</span>
                    </span>
                  ) : (
                    <span className="text-slate-400">none</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  {p.status === "bidding" ? (
                    <button className={btnCls + " px-3 py-1.5"} onClick={() => setQuoting(p)}>{p.my_quote ? "Revise" : "Submit quote"}</button>
                  ) : (
                    <span className="text-xs text-slate-400">opens at {p.min_size} buyers</span>
                  )}
                </td>
              </tr>
            ))}
            {dash.pools.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-500">No pools for your brands in this city yet.</td></tr>
            )}
          </tbody>
        </table>
      </Card>

      {quoting && <QuoteComposer key={quoting.id} pool={quoting} dealer={d} onDone={(m) => { setQuoting(null); if (m) setBanner(m); reload(); }} />}
    </div>
  );
}

function QuoteComposer({ pool, dealer, onDone }: { pool: DealerPool; dealer: Dealer; onDone: (message?: string) => void }) {
  const [text, setText] = useState(() => sampleQuote(pool, dealer.name));
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function parse() {
    setBusy(true);
    setMsg(null);
    try {
      setPreview(await post<Preview>("/api/quotes/parse", { pool_id: pool.id, text }));
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // Re-analyse in the browser while the dealer edits rows (pricing.ts is shared with the server).
  function updateItems(items: LineItem[]) {
    if (!preview) return;
    setPreview({ ...preview, items, analysis: analyzeQuote(items, preview.freebies, benchmark(pool.vehicle, pool.city)) });
  }

  async function submit() {
    if (!preview) return;
    setBusy(true);
    try {
      const r = await post<{ rank: number; of: number }>("/api/quotes", {
        pool_id: pool.id,
        dealer_id: dealer.id,
        line_items: preview.items,
        freebies: preview.freebies,
        waiting_weeks: preview.waiting_weeks,
        raw_text: text,
        parsed_by: preview.source,
      });
      onDone(`Quote sent to ${pool.member_count} buyers for the ${pool.vehicle.model} pool. You're ranked #${r.rank} of ${r.of}.`);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const a = preview?.analysis;

  return (
    <Card className="mt-6 border-orange-200">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-lg font-bold">
            Quote for {pool.vehicle.brand} {pool.vehicle.model} · {pool.member_count} buyers
          </h2>
          <p className="text-sm text-slate-500">Paste your quotation exactly as you&apos;d send it on WhatsApp or email. The AI turns it into line items.</p>
        </div>
        <button className="text-sm text-slate-500 hover:text-slate-900" onClick={() => onDone()}>Close</button>
      </div>

      <div className="mt-4 grid gap-6 lg:grid-cols-2">
        <div>
          <textarea className={inputCls + " h-80 font-mono text-xs"} value={text} onChange={(e) => setText(e.target.value)} />
          <button className={btnCls + " mt-3"} onClick={parse} disabled={busy}>{busy ? "Parsing…" : "Parse quotation"}</button>
          {msg && <p className="mt-2 text-sm text-red-600">{msg}</p>}
        </div>

        <div>
          {!preview && <p className="rounded-lg bg-slate-50 p-6 text-sm text-slate-500">The parsed line items and the buyer-side analysis show up here. Buyers see the same flags you see.</p>}
          {preview && a && (
            <div>
              <div className="flex items-center gap-2 text-sm text-slate-600">
                <SourceTag source={preview.source} /> {preview.items.length} line items, {preview.freebies.length} freebies, {preview.waiting_weeks ?? "?"} weeks delivery
              </div>
              {preview.ai_error && <p className="mt-1 text-xs text-amber-700">AI provider unavailable ({preview.ai_error}), so the rule engine was used.</p>}
              <table className="mt-3 w-full text-sm">
                <tbody>
                  {preview.items.map((li, i) => (
                    <tr key={i} className="border-b border-slate-100">
                      <td className="py-1 pr-2 text-slate-700">{li.label}</td>
                      <td className="py-1 pr-2">
                        <select
                          className="rounded border border-slate-200 bg-white px-1 py-0.5 text-xs"
                          value={li.category}
                          onChange={(e) => updateItems(preview.items.map((x, j) => (j === i ? { ...x, category: e.target.value as LineItem["category"] } : x)))}
                        >
                          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                        </select>
                      </td>
                      <td className={`py-1 text-right tabular-nums ${li.amount < 0 ? "text-emerald-700" : ""}`}>{rupees(li.amount)}</td>
                      <td className="py-1 pl-2">
                        <button aria-label="Remove line" className="text-slate-400 hover:text-red-600" onClick={() => updateItems(preview.items.filter((_, j) => j !== i))}>×</button>
                      </td>
                    </tr>
                  ))}
                  {preview.freebies.map((f, i) => (
                    <tr key={`f${i}`} className="border-b border-slate-100 text-emerald-800">
                      <td className="py-1" colSpan={2}>Free: {f.item}</td>
                      <td className="py-1 text-right tabular-nums">~{rupees(f.value)}</td>
                      <td />
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="mt-4 grid grid-cols-3 gap-2 text-sm">
                <div className="rounded-lg bg-slate-50 p-2"><p className="text-xs text-slate-500">Buyer pays</p><p className="font-semibold tabular-nums">{lakh(a.payable)}</p></div>
                <div className="rounded-lg bg-slate-50 p-2"><p className="text-xs text-slate-500">True cost</p><p className="font-semibold tabular-nums">{lakh(a.true_cost)}</p></div>
                <div className="rounded-lg bg-red-50 p-2"><p className="text-xs text-red-700">Padding flagged</p><p className="font-semibold tabular-nums text-red-800">{rupees(a.avoidable)}</p></div>
              </div>
              <p className="mt-3 text-sm">
                {pool.best === null ? (
                  <span className="text-emerald-700">You&apos;d be the first quote in this pool.</span>
                ) : a.true_cost <= pool.best ? (
                  <span className="text-emerald-700">This beats the current best ({lakh(pool.best)}). You&apos;d rank #1.</span>
                ) : (
                  <span className="text-amber-700">
                    Current best is {lakh(pool.best)}, {rupees(a.true_cost - pool.best)} cheaper than this. Dropping the flagged padding gets you to {lakh(a.best_case)}.
                  </span>
                )}
              </p>
              {a.flags.length > 0 && (
                <ul className="mt-3 space-y-1">
                  {a.flags.map((f, i) => (
                    <li key={i} className={`rounded px-2 py-1 text-xs ${f.severity === "high" ? "bg-red-50 text-red-800" : f.severity === "medium" ? "bg-amber-50 text-amber-900" : "bg-slate-50 text-slate-600"}`}>{f.title}</li>
                  ))}
                </ul>
              )}
              <button className={btnCls + " mt-4 w-full"} onClick={submit} disabled={busy}>Submit to {pool.member_count} buyers</button>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
