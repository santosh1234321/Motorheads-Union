"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import { PoolHeader } from "@/components/PoolHeader";
import { Card, IntentBadge, btnCls, btnGhostCls, inputCls, lakh, post, useApi, useMembership } from "@/components/ui";
import type { PoolDetail } from "@/lib/service";

export default function BookTogetherPage() {
  const { id } = useParams<{ id: string }>();
  const { data: p, error, reload } = useApi<PoolDetail>(`/api/pools/${id}`);
  const { memberId } = useMembership(id);
  const [day, setDay] = useState("");
  const [dealerId, setDealerId] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  if (error) return <p className="p-10 text-red-600">{error}</p>;
  if (!p) return <p className="p-10 text-slate-500">Loading…</p>;
  const me = p.members.find((m) => m.id === memberId);
  const act = async (body: object) => {
    setMsg(null);
    try {
      await post(`/api/pools/${id}/booking`, { member_id: memberId, ...body });
      reload();
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <PoolHeader p={p} tab="book" />
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <Card className="bg-slate-50">
            <h2 className="text-lg font-bold">Book together, on the same day</h2>
            <p className="mt-1 text-sm text-slate-600">
              When the group&apos;s serious buyers walk in together, the dealer sees confirmed sales instead of maybes. That&apos;s when the last bit of discount,
              free accessories or a faster delivery slot usually appears. Everyone still buys individually and can drop out.
            </p>
          </Card>

          {p.bookings.length === 0 && <Card className="text-sm text-slate-500">No booking day proposed yet.{me ? " Propose one on the right." : ""}</Card>}
          {p.bookings.map((b) => {
            const mine = b.going.some((g) => g.id === memberId);
            const q = p.quotes.find((x) => x.dealer_id === b.dealer_id);
            return (
              <Card key={b.id} className={mine ? "border-orange-300 ring-1 ring-orange-200" : ""}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xl font-bold">{new Date(b.day).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</p>
                    <p className="text-sm text-slate-600">
                      at <strong>{b.dealer_name ?? "dealer to be decided"}</strong>
                      {q ? ` · current offer ${lakh(q.analysis.true_cost)} (#${q.rank})` : ""} · proposed by {b.proposed_by_name ?? "a buyer"}
                    </p>
                  </div>
                  {me && (
                    <button onClick={() => act({ action: mine ? "leave" : "rsvp", booking_id: b.id })} className={mine ? btnGhostCls : btnCls}>
                      {mine ? "I can't make it" : "I'm in"}
                    </button>
                  )}
                </div>
                <p className="mt-4 text-sm font-medium">{b.going.length} buyer{b.going.length === 1 ? "" : "s"} going</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {b.going.map((g) => (
                    <li key={g.id} className="flex items-center gap-1.5 rounded-full bg-slate-100 py-1 pl-3 pr-1.5 text-xs">
                      {g.id === memberId ? "You" : g.name} <IntentBadge intent={g.intent} />
                    </li>
                  ))}
                </ul>
                {b.going.length >= 5 && (
                  <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
                    {b.going.length} confirmed buyers is a strong hand. Ask {b.dealer_name ?? "the dealer"} for one more concession before the day, through Contact dealer.
                  </p>
                )}
              </Card>
            );
          })}
        </div>

        <aside>
          <Card>
            <h3 className="font-semibold">Propose a booking day</h3>
            {me ? (
              <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); act({ action: "propose", day, dealer_id: dealerId || null }); setDay(""); }}>
                <input type="date" required className={inputCls} value={day} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setDay(e.target.value)} />
                <select className={inputCls} value={dealerId} onChange={(e) => setDealerId(e.target.value)}>
                  <option value="">Dealer: decide later</option>
                  {p.quotes.map((q) => <option key={q.dealer_id} value={q.dealer_id}>#{q.rank} {q.dealer.name} · {lakh(q.analysis.true_cost)}</option>)}
                </select>
                <button className={btnCls + " w-full"}>Propose</button>
                <p className="text-xs text-slate-500">Everyone in the pool sees it in the group chat.</p>
              </form>
            ) : (
              <p className="mt-2 text-sm text-slate-500">Join the pool to propose a day or say you&apos;re in.</p>
            )}
            {msg && <p className="mt-2 text-sm text-red-600">{msg}</p>}
          </Card>
        </aside>
      </div>
    </div>
  );
}
