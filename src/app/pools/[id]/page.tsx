"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ContactPanel } from "@/components/ContactPanel";
import { PoolHeader } from "@/components/PoolHeader";
import { Card, GroupProgress, INTENTS, type IntentKey, SourceTag, btnCls, btnGhostCls, groupStrength, inputCls, lakh, post, rupees, useApi, useMembership, userKey, savingText, savingTone } from "@/components/ui";
import type { Dealer, PoolDetail, RankedQuote } from "@/lib/service";

const QUESTIONS = ["Which offer should I take?", "Why is one quote more expensive than another?", "What should I push back on?", "Which dealer delivers fastest?"];

export default function PoolPage() {
  const { id } = useParams<{ id: string }>();
  const { data: p, error, reload } = useApi<PoolDetail>(`/api/pools/${id}`);
  const { memberId, save } = useMembership(id);
  const me = p?.members.find((m) => m.id === memberId);
  const [contact, setContact] = useState<Dealer | null>(null);
  const { data: unread, reload: reloadUnread } = useApi<Record<string, number>>(memberId ? `/api/messages?pool_id=${id}&member_id=${memberId}` : null);

  if (error) return <p className="p-10 text-red-600">{error}</p>;
  if (!p) return <p className="p-10 text-slate-500">Loading…</p>;
  const v = p.vehicle;
  const g = groupStrength(p.members.length, p.min_size, p.target_size);
  const openContact = (d: Dealer) => setContact(d);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <PoolHeader p={p} tab="offers" />

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-lg font-semibold">
                {p.members.length} buyers <span className="text-sm font-normal text-slate-500">· preferred {p.target_size}, quotes open from {p.min_size}</span>
              </p>
              <p className="text-sm text-slate-500">
                {p.committed} paid token · {p.trade_ins} with a trade-in · commitment <strong className="text-slate-900">{p.commitment}/100</strong>
              </p>
            </div>
            <GroupProgress members={p.members.length} min={p.min_size} target={p.target_size} className="mt-4" tall />
            <p className={`mt-3 text-sm font-medium ${g.tone}`}>{g.label}</p>
            <p className="mt-1 text-sm text-slate-600">
              {p.status === "forming"
                ? `${p.eligible_dealers.length} authorised ${v.brand} dealers in ${p.city.name} can quote once ${p.min_size} buyers join. Bigger groups usually get bigger discounts, and there's no upper limit.`
                : `${p.quotes.length} of ${p.eligible_dealers.length} eligible dealers have quoted. New buyers can still join; dealers often sharpen offers as the group grows.`}
            </p>
            <DemoButton
              label={p.status === "forming" ? `▶ Demo: simulate ${Math.max(1, p.min_size - p.members.length)} more buyers joining` : "▶ Demo: simulate 3 more buyers joining"}
              run={() => post(`/api/pools/${id}/simulate`, { action: "joins", count: p.status === "forming" ? Math.max(1, p.min_size - p.members.length) : 3 })}
              done={reload}
            />
          </Card>

          <section>
            <div className="flex items-end justify-between">
              <h2 className="text-xl font-bold">Dealer offers</h2>
              <p className="text-xs text-slate-500">Ranked by true cost = payable − TCS (claimable) − freebie value</p>
            </div>
            {p.quotes.length === 0 && (
              <Card className="mt-3 text-sm text-slate-500">
                {p.status === "forming" ? `No quotes yet. Dealers are invited once ${p.min_size} buyers have joined.` : "Dealers have been invited. Quotes usually arrive within a day."}
              </Card>
            )}
            <div className="mt-3 space-y-3">
              {p.quotes.map((q) => (
                <OfferCard key={q.id} q={q} listOnRoad={p.benchmark.total} myChoice={me?.opted_quote_id === q.id} canChoose={Boolean(me)} unread={unread?.[q.dealer_id] ?? 0} onContact={() => openContact(q.dealer)} onChoose={async () => {
                  await post(`/api/pools/${id}/optin`, { member_id: memberId, quote_id: me?.opted_quote_id === q.id ? null : q.id });
                  reload();
                }} />
              ))}
            </div>
          </section>

          {p.quotes.length > 0 && <AiPanel poolId={id} onRound2={reload} />}
        </div>

        <aside className="space-y-6">
          <JoinCard p={p} memberName={me?.name} onJoined={(mid) => { save(mid); reload(); }} />

          {me?.opted_quote_id && <DealCertificate p={p} memberId={me.id} quoteId={me.opted_quote_id} name={me.name} />}

          <Link href={`/pools/${id}/chat`} className="block rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-orange-300">
            <p className="font-semibold">Group chat <span className="text-sm font-normal text-slate-500">· {p.posts} messages</span></p>
            <p className="mt-1 text-sm text-slate-600">{p.intents.ready} ready to book · {p.intents.serious} serious · {p.intents.exploring} exploring</p>
            <p className="mt-2 text-sm font-medium text-orange-700">Open the chat →</p>
          </Link>

          <Card>
            <h3 className="font-semibold">Fair on-road benchmark</h3>
            <p className="text-xs text-slate-500">No discount, no padding · {p.city.state} rates</p>
            <dl className="mt-3 space-y-1.5 text-sm">
              {[
                ["Ex-showroom", p.benchmark.ex_showroom],
                [`Road tax (${Math.round((v.type === "car" ? p.city.car_road_tax : p.city.bike_road_tax) * 100)}%${v.fuel === "electric" ? ", EV concession" : ""})`, p.benchmark.rto],
                ["Insurance (est.)", p.benchmark.insurance],
                ["TCS 1% (claimable)", p.benchmark.tcs],
                ["FASTag + registration", p.benchmark.fastag + p.benchmark.registration],
              ].map(([k, n]) => (
                <div key={k as string} className="flex justify-between">
                  <dt className="text-slate-600">{k}</dt>
                  <dd className="tabular-nums">{rupees(n as number)}</dd>
                </div>
              ))}
              <div className="flex justify-between border-t border-slate-200 pt-2 font-semibold">
                <dt>List on-road</dt>
                <dd className="tabular-nums">{rupees(p.benchmark.total)}</dd>
              </div>
            </dl>
          </Card>

          <Card>
            <h3 className="font-semibold">Dealers for this pool</h3>
            <p className="text-xs text-slate-500">Authorised {v.brand} {v.type === "car" ? "car" : "bike"} dealers in {p.city.name}</p>
            <ul className="mt-3 space-y-2">
              {p.eligible_dealers.map((d) => {
                const quoted = p.quotes.find((q) => q.dealer_id === d.id);
                const n = unread?.[d.id] ?? 0;
                return (
                  <li key={d.id} className="flex items-center justify-between gap-2 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{d.name}</p>
                      <p className="text-xs text-slate-500">{d.area} · ★ {d.rating} · {quoted ? `quote #${quoted.rank}` : "no quote yet"}</p>
                    </div>
                    <button onClick={() => openContact(d)} className="relative shrink-0 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50">
                      Contact
                      {n > 0 && <span className="absolute -right-1.5 -top-1.5 rounded-full bg-orange-600 px-1.5 text-[10px] text-white">{n}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card>
            <h3 className="font-semibold">Buyers in this pool</h3>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {p.members.map((m) => (
                <li key={m.id} title={`${INTENTS[m.intent].label}${m.token_paid ? " · token paid" : ""}`} className={`rounded-full px-2.5 py-1 text-xs ${m.id === memberId ? "bg-orange-600 text-white" : INTENTS[m.intent].cls}`}>
                  {m.name}
                  {m.opted_quote_id ? " ✓" : ""}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-slate-500">Green = ready to book · blue = serious · grey = exploring · ✓ = picked an offer</p>
          </Card>
        </aside>
      </div>
      {contact && (
        <ContactPanel dealer={contact} poolId={id} memberId={me ? memberId : null} vehicleName={`${v.brand} ${v.model}`} onClose={() => { setContact(null); reloadUnread(); }} />
      )}
    </div>
  );
}

function OfferCard({ q, listOnRoad, myChoice, canChoose, onChoose, onContact, unread }: { q: RankedQuote; listOnRoad: number; myChoice: boolean; canChoose: boolean; onChoose: () => void; onContact: () => void; unread: number }) {
  const [open, setOpen] = useState(false);
  const a = q.analysis;
  return (
    <Card className={`${q.rank === 1 ? "border-emerald-300 ring-1 ring-emerald-200" : ""} ${myChoice ? "!border-orange-400 ring-2 ring-orange-200" : ""}`}>
      <div className="flex flex-wrap items-start gap-4">
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${q.rank === 1 ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-700"}`}>#{q.rank}</div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {q.dealer.name} <span className="text-sm font-normal text-slate-500">· {q.dealer.area} · ★ {q.dealer.rating}</span>
          </p>
          <p className="text-xs text-slate-500">
            Round {q.round} · delivery in {q.waiting_weeks ?? "?"} weeks · valid till {validTill(q.created_at)} · {q.opt_ins} buyer{q.opt_ins === 1 ? "" : "s"} chose this
          </p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold tabular-nums text-slate-900">{lakh(a.true_cost)}</p>
          <p className={`text-xs font-medium ${savingTone(a.saving_vs_list)}`}>{savingText(a.saving_vs_list)} vs {lakh(listOnRoad)}</p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <Stat k="Dealer asks" v={rupees(a.payable)} />
        <Stat k="Discount" v={rupees(a.discount)} />
        <Stat k="Freebies" v={rupees(a.freebie_value)} />
        <Stat k="Padding found" v={rupees(a.avoidable)} warn={a.avoidable > 0} />
      </div>

      {a.flags.length > 0 && (
        <ul className="mt-4 space-y-1.5">
          {a.flags.map((f, i) => (
            <li key={i} className={`rounded-lg px-3 py-2 text-sm ${f.severity === "high" ? "bg-red-50 text-red-800" : f.severity === "medium" ? "bg-amber-50 text-amber-900" : "bg-slate-50 text-slate-700"}`}>
              <span className="font-medium">{f.title}.</span> <span className="opacity-80">{f.detail}</span>
            </li>
          ))}
        </ul>
      )}
      {a.avoidable > 0 && (
        <p className="mt-2 text-sm text-slate-600">
          If you push back on the flagged items: <strong className="text-emerald-700">{lakh(a.best_case)}</strong>
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {canChoose && (
          <button onClick={onChoose} className={myChoice ? btnGhostCls : btnCls}>
            {myChoice ? "Undo my choice" : "I'd buy at this price"}
          </button>
        )}
        <button onClick={onContact} className={btnGhostCls + " relative"}>
          Contact dealer
          {unread > 0 && <span className="absolute -right-1.5 -top-1.5 rounded-full bg-orange-600 px-1.5 text-[10px] text-white">{unread}</span>}
        </button>
        <button onClick={() => setOpen(!open)} className="text-sm font-medium text-slate-600 hover:text-slate-900">
          {open ? "Hide" : "Show"} line items
        </button>
      </div>
      {open && (
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          <table className="w-full text-sm">
            <tbody>
              {q.line_items.map((li, i) => (
                <tr key={i} className="border-b border-slate-100">
                  <td className="py-1.5 text-slate-700">{li.label}</td>
                  <td className="py-1.5 text-xs text-slate-400">{li.category}</td>
                  <td className={`py-1.5 text-right tabular-nums ${li.amount < 0 ? "text-emerald-700" : ""}`}>{rupees(li.amount)}</td>
                </tr>
              ))}
              {q.freebies.map((f, i) => (
                <tr key={`f${i}`} className="border-b border-slate-100 text-emerald-800">
                  <td className="py-1.5">Free: {f.item}</td>
                  <td className="py-1.5 text-xs">freebie</td>
                  <td className="py-1.5 text-right tabular-nums">~{rupees(f.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {q.raw_text && <pre className="max-h-64 overflow-auto rounded-lg bg-slate-900 p-3 text-xs leading-relaxed text-slate-100">{q.raw_text}</pre>}
        </div>
      )}
    </Card>
  );
}

function Stat({ k, v, warn }: { k: string; v: string; warn?: boolean }) {
  return (
    <div className="rounded-lg bg-slate-50 px-3 py-2">
      <p className="text-xs text-slate-500">{k}</p>
      <p className={`font-semibold tabular-nums ${warn ? "text-red-700" : "text-slate-900"}`}>{v}</p>
    </div>
  );
}

function JoinCard({ p, memberName, onJoined }: { p: PoolDetail; memberName?: string; onJoined: (id: string) => void }) {
  const [name, setName] = useState("");
  const [token, setToken] = useState(true);
  const [finance, setFinance] = useState(false);
  const [intent, setIntent] = useState<IntentKey>("serious");
  const [tradeIn, setTradeIn] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  if (memberName)
    return (
      <Card className="border-orange-200 bg-orange-50">
        <p className="font-semibold text-orange-900">You&apos;re in, {memberName.split(" ")[0]}.</p>
        <p className="mt-1 text-sm text-orange-900/80">
          {p.status === "forming" ? "Share this pool. Every buyer who joins strengthens the group's bargaining power." : "Compare the offers, message dealers, and use the Group chat tab to line up with other serious buyers. Tap \"I'd buy at this price\" on the offer you want; you can change your mind."}
        </p>
      </Card>
    );
  if (p.status === "closed") return <Card>This pool is closed.</Card>;

  return (
    <Card>
      <h3 className="font-semibold">Join this pool</h3>
      <p className="mt-1 text-sm text-slate-500">Free to join. You only buy if you like the final price.</p>
      <form
        className="mt-4 space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            const r = await post<{ member_id: string }>(`/api/pools/${p.id}/join`, { name, token_paid: token, finance_ready: finance, intent, user_key: userKey(), trade_in: tradeIn });
            onJoined(r.member_id);
          } catch (err) {
            setMsg((err as Error).message);
          }
        }}
      >
        <input required className={inputCls} placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />
        <div>
          <p className="mb-1 text-xs font-medium text-slate-600">How close are you to buying?</p>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(INTENTS) as IntentKey[]).map((k) => (
              <button type="button" key={k} onClick={() => setIntent(k)} className={`rounded-full border px-2.5 py-1 text-xs font-medium ${intent === k ? INTENTS[k].cls + " border-transparent ring-2 ring-orange-300" : "border-slate-300 text-slate-600"}`}>
                {INTENTS[k].label}
              </button>
            ))}
          </div>
        </div>
        <label className="flex items-start gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={token} onChange={(e) => setToken(e.target.checked)} className="mt-0.5 accent-orange-600" />
          <span>
            Pay {p.vehicle.type === "car" ? "₹5,000" : "₹1,000"} refundable token <span className="text-slate-400">(simulated, no real payment)</span>
          </span>
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={finance} onChange={(e) => setFinance(e.target.checked)} className="accent-orange-600" />
          Loan pre-approved / paying cash
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={tradeIn} onChange={(e) => setTradeIn(e.target.checked)} className="accent-orange-600" />
          I have an old {p.vehicle.type} to exchange
        </label>
        <button className={btnCls + " w-full"}>Join pool</button>
        {msg && <p className="text-sm text-red-600">{msg}</p>}
      </form>
    </Card>
  );
}

function AiPanel({ poolId, onRound2 }: { poolId: string; onRound2: () => void }) {
  const [q, setQ] = useState("");
  const [answer, setAnswer] = useState<{ answer: string; source: string } | null>(null);
  const [draft, setDraft] = useState<{ draft: string; source: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function ask(text: string) {
    setQ(text);
    setBusy("ask");
    try {
      setAnswer(await post(`/api/pools/${poolId}/ask`, { question: text }));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card className="border-violet-200">
      <h2 className="text-lg font-bold">Ask the deal advisor</h2>
      <p className="text-sm text-slate-500">Answers come only from the quotes above.</p>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (q.trim()) ask(q);
        }}
      >
        <input className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Is the insurance in offer #2 a rip-off?" />
        <button className={btnCls} disabled={busy !== null}>{busy === "ask" ? "…" : "Ask"}</button>
      </form>
      <div className="mt-2 flex flex-wrap gap-2">
        {QUESTIONS.map((x) => (
          <button key={x} onClick={() => ask(x)} className="rounded-full bg-violet-50 px-3 py-1 text-xs text-violet-800 hover:bg-violet-100">{x}</button>
        ))}
      </div>
      {answer && (
        <div className="mt-4 whitespace-pre-wrap rounded-lg bg-slate-50 p-4 text-sm leading-relaxed text-slate-800">
          <div className="mb-2"><SourceTag source={answer.source} /></div>
          {answer.answer}
        </div>
      )}

      <div className="mt-6 border-t border-slate-200 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-semibold">Negotiation round 2</h3>
            <p className="text-sm text-slate-500">Draft a message asking every other dealer to beat the leader. A human reviews it before it goes out.</p>
          </div>
          <button
            className={btnGhostCls}
            disabled={busy !== null}
            onClick={async () => {
              setBusy("counter");
              try {
                setDraft(await post(`/api/pools/${poolId}/counter`, {}));
              } finally {
                setBusy(null);
              }
            }}
          >
            {busy === "counter" ? "Drafting…" : "Draft counter-offer"}
          </button>
        </div>
        {draft && (
          <div className="mt-3">
            <div className="mb-1"><SourceTag source={draft.source} /></div>
            <textarea className={inputCls + " h-44 font-mono text-xs"} defaultValue={draft.draft} />
            <DemoButton label="▶ Demo: send to dealers and simulate their responses" run={() => post<{ changes: string[] }>(`/api/pools/${poolId}/simulate`, { action: "round2" })} done={onRound2} describe={(r) => (r as { changes: string[] }).changes.join(" · ") || "No other dealers to respond."} />
          </div>
        )}
      </div>
    </Card>
  );
}

/** Fast-forwards something that would take days in real life (other buyers joining, dealers replying). */
function DemoButton({ label, run, done, describe }: { label: string; run: () => Promise<unknown>; done: () => void; describe?: (r: unknown) => string }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  return (
    <div className="mt-3">
      <button
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            const r = await run();
            if (describe) setResult(describe(r));
            done();
          } finally {
            setBusy(false);
          }
        }}
        className="rounded-lg border border-dashed border-violet-300 bg-violet-50 px-3 py-1.5 text-xs font-medium text-violet-800 hover:bg-violet-100 disabled:opacity-50"
      >
        {busy ? "Simulating…" : label}
      </button>
      {result && <p className="mt-2 text-sm font-medium text-emerald-700">{result}</p>}
    </div>
  );
}

/** Quotes hold for 7 days from when the dealer sent them. */
function validTill(createdAt: string) {
  const d = new Date(createdAt.replace(" ", "T") + "Z");
  d.setDate(d.getDate() + 7);
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

/** Short code the dealer can check, derived from the buyer and the offer. */
function certCode(memberId: string, quoteId: string) {
  let h = 2166136261;
  for (const c of memberId + quoteId) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return "MHU-" + (h >>> 0).toString(36).toUpperCase().padStart(7, "0").slice(0, 7);
}

/** Once a buyer picks an offer, they get a price-lock certificate to take to the showroom. */
function DealCertificate({ p, memberId, quoteId, name }: { p: PoolDetail; memberId: string; quoteId: string; name: string }) {
  const q = p.quotes.find((x) => x.id === quoteId);
  if (!q) return null;
  return (
    <div className="rounded-2xl border-2 border-dashed border-emerald-400 bg-emerald-50 p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Your deal certificate</p>
      <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-900">{rupees(q.analysis.payable)}</p>
      <p className="text-sm text-emerald-900">on-road at <strong>{q.dealer.name}</strong>, {q.dealer.area}</p>
      <dl className="mt-3 space-y-1 text-xs text-emerald-900/80">
        <div className="flex justify-between"><dt>Buyer</dt><dd>{name}</dd></div>
        <div className="flex justify-between"><dt>Vehicle</dt><dd>{p.vehicle.brand} {p.vehicle.model} {p.vehicle.variant}</dd></div>
        <div className="flex justify-between"><dt>Price valid till</dt><dd>{validTill(q.created_at)}</dd></div>
        <div className="flex justify-between"><dt>Code</dt><dd className="font-mono font-bold">{certCode(memberId, quoteId)}</dd></div>
      </dl>
      <p className="mt-3 text-xs text-emerald-800">Show this at the showroom. The dealer has agreed to honour this exact price, with no extra handling or &quot;mandatory&quot; charges. In this demo, the certificate is simulated.</p>
      <button onClick={() => window.print()} className="mt-3 text-xs font-semibold text-emerald-800 underline">Print / save as PDF</button>
    </div>
  );
}
