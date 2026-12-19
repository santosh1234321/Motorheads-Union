"use client";

import Link from "next/link";
import { useState } from "react";
import { GroupProgress, IntentBar, IntentBadge, StatusBadge, btnCls, btnGhostCls, lakh, savingText, savingTone, useApi } from "@/components/ui";
import { VehiclePhoto } from "@/components/VehiclePhoto";
import type { myPools } from "@/lib/service";

type Mine = ReturnType<typeof myPools>;

const DEMO_BUYERS = [
  { key: "u_seed_0", name: "Aditya K.", note: "Hyundai Creta vs Mahindra XUV 3XO, Mumbai" },
  { key: "u_seed_1", name: "Meera S.", note: "RE Classic 350 vs Honda CB350, Mumbai" },
  { key: "u_seed_2", name: "Rohan D.", note: "RE Himalayan 450 vs KTM 390 Duke, Bengaluru" },
];

export default function MyPools() {
  // Read once on mount; the page renders nothing user-specific until data loads.
  const [key, setKey] = useState<string | null>(() => (typeof window === "undefined" ? null : localStorage.getItem("mhu_user")));
  const { data } = useApi<Mine>(key ? `/api/me?key=${key}` : null);

  function become(k: string, members: Mine = []) {
    localStorage.setItem("mhu_user", k);
    // Remember membership per pool so pool pages recognise this buyer too.
    const all = JSON.parse(localStorage.getItem("mhu_members") || "{}");
    members.forEach((m) => (all[m.pool_id] = m.member.id));
    localStorage.setItem("mhu_members", JSON.stringify(all));
    setKey(k);
  }

  const mine = data ?? [];
  const best = [...mine].filter((m) => m.best).sort((a, b) => a.best!.true_cost - b.best!.true_cost);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-bold">My pools</h1>
      <p className="mt-1 text-slate-600">Deciding between models? Join each pool, compare the best group offers side by side, and move when the time is right.</p>

      {key && data && mine.length > 0 && (
        <>
          <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {mine.map((m) => (
              <div key={m.pool_id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <VehiclePhoto vehicle={m.vehicle} className="aspect-[16/9] w-full" />
                <div className="space-y-3 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{m.vehicle.brand} {m.vehicle.model}</p>
                      <p className="text-xs text-slate-500">{m.vehicle.variant} · {m.city}</p>
                    </div>
                    <StatusBadge status={m.status} />
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-600">You: <IntentBadge intent={m.member.intent} /></div>
                  <GroupProgress members={m.members} min={m.min_size} target={m.target_size} />
                  <p className="text-xs text-slate-500">{m.members} buyers · preferred {m.target_size}</p>
                  <IntentBar intents={m.intents} />
                  <div className="rounded-xl bg-slate-50 p-3">
                    {m.best ? (
                      <>
                        <p className="text-xs text-slate-500">Best of {m.quotes} offers</p>
                        <p className="text-xl font-bold tabular-nums">{lakh(m.best.true_cost)}</p>
                        <p className={`text-xs ${savingTone(m.best.saving)}`}>{savingText(m.best.saving)} · {m.best.dealer} · {m.best.waiting_weeks}w delivery</p>
                      </>
                    ) : (
                      <p className="text-sm text-slate-500">No offers yet. {m.min_size - m.members > 0 ? `${m.min_size - m.members} more buyer${m.min_size - m.members === 1 ? "" : "s"} needed.` : ""}</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Link href={`/pools/${m.pool_id}`} className={btnCls + " flex-1"}>Open pool</Link>
                    <Link href={`/pools/${m.pool_id}/chat`} className={btnGhostCls}>Chat · {m.posts}</Link>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {best.length > 1 && (
            <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold">Side by side</h2>
              <table className="mt-3 w-full text-sm">
                <thead className="text-left text-xs uppercase text-slate-500">
                  <tr><th className="py-2">Vehicle</th><th>Best price</th><th>Saving</th><th>Delivery</th><th>Ready to book</th></tr>
                </thead>
                <tbody>
                  {best.map((m, i) => (
                    <tr key={m.pool_id} className="border-t border-slate-100">
                      <td className="py-2 font-medium">{m.vehicle.brand} {m.vehicle.model} {i === 0 && <span className="ml-1 rounded bg-emerald-100 px-1.5 text-[11px] text-emerald-800">cheapest</span>}</td>
                      <td className="tabular-nums">{lakh(m.best!.true_cost)}</td>
                      <td className={`tabular-nums ${savingTone(m.best!.saving)}`}>{savingText(m.best!.saving)}</td>
                      <td>{m.best!.waiting_weeks} weeks</td>
                      <td>{m.intents.ready} of {m.members}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 text-xs text-slate-500">Tip: once you decide, set yourself to &quot;Ready to book&quot; in that pool and &quot;Just exploring&quot; in the other, so each group knows where you stand.</p>
            </div>
          )}
        </>
      )}

      {(!key || (data && mine.length === 0)) && (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="font-semibold">You haven&apos;t joined any pools yet.</p>
          <p className="mt-1 text-sm text-slate-500">Join one or more pools from <Link href="/pools" className="text-orange-700 underline">Browse pools</Link>, or look around as a demo buyer:</p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {DEMO_BUYERS.map((b) => (
              <button
                key={b.key}
                onClick={async () => become(b.key, await (await fetch(`/api/me?key=${b.key}`)).json())}
                className="rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-left text-sm hover:bg-violet-100"
              >
                <p className="font-semibold text-violet-900">View as {b.name}</p>
                <p className="text-xs text-violet-700">{b.note}</p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
