"use client";

import Link from "next/link";
import { useState } from "react";
import { Card, PoolCard, SourceTag, btnCls, inputCls, lakh, post, useApi } from "@/components/ui";
import { VehiclePhoto } from "@/components/VehiclePhoto";
import type { PoolSummary } from "@/lib/service";
import type { Vehicle } from "@/lib/pricing";

type MatchResult = {
  intent: { summary: string; source: string; type: string; city: string | null };
  results: { vehicle: Vehicle; why: string[]; on_road: number | null; pools: PoolSummary[] }[];
};

const EXAMPLES = [
  "Royal Enfield under 2.5 lakh in Bangalore",
  "Automatic SUV for a family of 5 in Mumbai, budget 18L",
  "First bike for college, sporty, Chennai",
  "Electric car under 14 lakh, Pune",
];

export default function Home() {
  const [tab, setTab] = useState<"car" | "bike">("bike");
  const { data: pools } = useApi<PoolSummary[]>("/api/pools");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [match, setMatch] = useState<MatchResult | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function search(text = q) {
    if (!text.trim()) return;
    setQ(text);
    setBusy(true);
    setErr(null);
    try {
      setMatch(await post<MatchResult>("/api/match", { query: text }));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const totalBuyers = pools?.reduce((s, p) => s + p.member_count, 0) ?? 0;
  const totalSaved = pools?.reduce((s, p) => s + Math.max(0, p.best_saving ?? 0) * p.member_count, 0) ?? 0;
  const shown = pools?.filter((p) => p.vehicle.type === tab).slice(0, 6) ?? [];

  return (
    <div>
      <section className="bg-gradient-to-b from-orange-50 to-slate-50">
        <div className="mx-auto max-w-6xl px-4 pb-12 pt-14">
          <p className="text-sm font-semibold uppercase tracking-wide text-orange-700">Cars · Motorcycles · Scooters</p>
          <h1 className="mt-2 max-w-3xl text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Don&apos;t negotiate alone. Bring your <span className="text-orange-600">crew of buyers.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-slate-600">
            Join a pool of people buying the same vehicle in your city. Dealers compete for the whole group, and our AI
            strips the padding out of every quote so you compare the <em>true</em> on-road price, not free floor mats.
          </p>

          <Card className="mt-8 max-w-3xl">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                search();
              }}
              className="flex gap-2"
            >
              <input className={inputCls + " py-3 text-base"} placeholder="Describe what you want to buy…" value={q} onChange={(e) => setQ(e.target.value)} />
              <button className={btnCls + " whitespace-nowrap px-5"} disabled={busy}>
                {busy ? "Thinking…" : "Find my pool"}
              </button>
            </form>
            <div className="mt-3 flex flex-wrap gap-2">
              {EXAMPLES.map((ex) => (
                <button key={ex} onClick={() => search(ex)} className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700 hover:bg-orange-100 hover:text-orange-800">
                  {ex}
                </button>
              ))}
            </div>
            {err && <p className="mt-3 text-sm text-red-600">{err}</p>}
          </Card>

          {match && (
            <div className="mt-6 max-w-3xl space-y-3">
              <p className="flex items-center gap-2 text-sm text-slate-600">
                <SourceTag source={match.intent.source} /> {match.intent.summary}
              </p>
              {match.results.length === 0 && <p className="text-sm text-slate-500">Nothing fits that yet. Try a higher budget or fewer filters.</p>}
              {match.results.map((r) => (
                <Card key={r.vehicle.id} className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="flex flex-1 items-center gap-3">
                    <VehiclePhoto vehicle={r.vehicle} rounded="rounded-lg" className="h-12 w-20 shrink-0" />
                    <div>
                      <p className="font-semibold">
                        {r.vehicle.brand} {r.vehicle.model} <span className="font-normal text-slate-500">{r.vehicle.variant}</span>
                      </p>
                      <p className="text-xs text-slate-500">
                        {lakh(r.vehicle.ex_showroom)} ex-showroom{r.on_road ? ` · ~${lakh(r.on_road)} on-road` : ""} {r.why.length > 0 && `· ${r.why.join(", ")}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {r.pools.length ? (
                      r.pools.map((p) => (
                        <Link key={p.id} href={`/pools/${p.id}`} className="rounded-lg border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-medium text-orange-800 hover:bg-orange-100">
                          {p.city.name} · {p.member_count} buyers →
                        </Link>
                      ))
                    ) : (
                      <Link href={`/pools?start=${r.vehicle.id}${match.intent.city ? `&city=${match.intent.city}` : ""}`} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                        {match.intent.city ? `Start the first ${match.intent.city[0].toUpperCase() + match.intent.city.slice(1)} pool →` : "Start a pool →"}
                      </Link>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}

          <dl className="mt-10 grid max-w-3xl grid-cols-3 gap-4">
            {[
              ["Buyers pooled", totalBuyers.toLocaleString("en-IN")],
              ["Open pools", String(pools?.length ?? 0)],
              ["Savings on the table", lakh(totalSaved)],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs uppercase tracking-wide text-slate-500">{k}</dt>
                <dd className="text-2xl font-bold text-slate-900">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12">
        <div className="flex items-end justify-between">
          <h2 className="text-2xl font-bold">Trending pools</h2>
          <div className="flex rounded-lg border border-slate-200 bg-white p-1 text-sm">
            {(["bike", "car"] as const).map((t) => (
              <button key={t} onClick={() => setTab(t)} className={`rounded-md px-4 py-1.5 font-medium ${tab === t ? "bg-slate-900 text-white" : "text-slate-600"}`}>
                {t === "car" ? "Cars" : "Bikes"}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((p) => (
            <PoolCard key={p.id} p={p} />
          ))}
        </div>
        <div className="mt-6 text-center">
          <Link href="/pools" className="text-sm font-semibold text-orange-700 hover:underline">
            See all pools →
          </Link>
        </div>
      </section>

      <section className="border-t border-slate-200 bg-white">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-12 sm:grid-cols-4">
          {[
            ["1. Pool up", "Join buyers who want the same model in your city. Each pool has a preferred size, but it can run smaller or bigger."],
            ["2. Dealers bid", "Once the minimum is reached, authorised dealers quote for the group. Message them, request a callback or book a test drive."],
            ["3. AI cleans quotes", "Handling fees, inflated insurance and \"mandatory\" accessories get flagged. TCS and freebies are adjusted."],
            ["4. You decide", "Compare true costs side by side. Pick an offer, or walk away. Nobody is forced to buy."],
          ].map(([t, d]) => (
            <div key={t}>
              <h3 className="font-semibold text-slate-900">{t}</h3>
              <p className="mt-1 text-sm text-slate-600">{d}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
