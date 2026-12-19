"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Card, Field, PoolCard, btnCls, inputCls, lakh, post, useApi } from "@/components/ui";
import type { City, Vehicle } from "@/lib/pricing";
import type { PoolSummary } from "@/lib/service";

type Meta = { cities: City[]; vehicles: Vehicle[] };

export default function PoolsPage() {
  const router = useRouter();
  const [city, setCity] = useState("");
  const [type, setType] = useState("");
  const { data: meta } = useApi<Meta>("/api/meta");
  const { data: pools } = useApi<PoolSummary[]>(`/api/pools?city=${city}&type=${type}`);

  const [form, setForm] = useState({ vehicle_id: "", city_id: "mumbai", target_size: 10, name: "" });
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    const qs = new URLSearchParams(window.location.search);
    const start = qs.get("start");
    const startCity = qs.get("city");
    // Pre-fill once from the URL after mount (reading it during render would break SSR hydration).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (start) setForm((f) => ({ ...f, vehicle_id: start, city_id: startCity || f.city_id }));
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    try {
      const r = await post<{ pool_id: string; member_id: string; reused: boolean }>("/api/pools", form);
      const all = JSON.parse(localStorage.getItem("mhu_members") || "{}");
      all[r.pool_id] = r.member_id;
      localStorage.setItem("mhu_members", JSON.stringify(all));
      router.push(`/pools/${r.pool_id}${r.reused ? "?joined=existing" : ""}`);
    } catch (err) {
      setMsg((err as Error).message);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Pools</h1>
          <p className="text-slate-600">Each pool is one model in one city. Dealers start quoting at the minimum size; the bigger the group, the better the deal.</p>
        </div>
        <div className="flex gap-2">
          <select className={inputCls + " min-w-36"} value={city} onChange={(e) => setCity(e.target.value)} aria-label="City">
            <option value="">All cities</option>
            {meta?.cities.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select className={inputCls + " min-w-36"} value={type} onChange={(e) => setType(e.target.value)} aria-label="Type">
            <option value="">Cars & bikes</option>
            <option value="car">Cars</option>
            <option value="bike">Bikes</option>
          </select>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="grid content-start gap-4 sm:grid-cols-2">
          {pools?.map((p) => <PoolCard key={p.id} p={p} />)}
          {pools?.length === 0 && <p className="text-slate-500">No pools match. Start one →</p>}
        </div>

        <Card className="h-fit lg:sticky lg:top-20">
          <h2 className="font-semibold">Start a pool</h2>
          <p className="mt-1 text-sm text-slate-500">If a pool for this model and city already exists, we&apos;ll add you to it instead, so demand stays in one place.</p>
          <form onSubmit={create} className="mt-4 space-y-3">
            <Field label="Vehicle">
              <select required className={inputCls} value={form.vehicle_id} onChange={(e) => setForm({ ...form, vehicle_id: e.target.value })}>
                <option value="">Choose…</option>
                {(["car", "bike"] as const).map((t) => (
                  <optgroup key={t} label={t === "car" ? "Cars" : "Bikes & scooters"}>
                    {meta?.vehicles.filter((v) => v.type === t).map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.brand} {v.model} {v.variant} ({lakh(v.ex_showroom)})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </Field>
            <Field label="City">
              <select className={inputCls} value={form.city_id} onChange={(e) => setForm({ ...form, city_id: e.target.value })}>
                {meta?.cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Preferred group size">
              <input type="number" min={3} max={100} className={inputCls} value={form.target_size} onChange={(e) => setForm({ ...form, target_size: +e.target.value })} />
              <span className="mt-1 block text-xs text-slate-500">Dealers can quote from {Math.max(3, Math.ceil((form.target_size || 0) * 0.5))} buyers. More than {form.target_size || 0} is welcome.</span>
            </Field>
            <Field label="Your name">
              <input required className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Priya S." />
            </Field>
            <button className={btnCls + " w-full"}>Create & join</button>
            {msg && <p className="text-sm text-red-600">{msg}</p>}
          </form>
        </Card>
      </div>
    </div>
  );
}
