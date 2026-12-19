"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { lakh, rupees } from "@/lib/pricing";
import type { PoolSummary } from "@/lib/service";
import { VehiclePhoto } from "./VehiclePhoto";

export { lakh, rupees };

export function useApi<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    if (!url) return;
    let live = true;
    fetch(url, { cache: "no-store" })
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || r.statusText);
        return j as T;
      })
      .then((j) => live && (setData(j), setError(null)))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [url, version]);
  return { data, error, reload };
}

export async function post<T = unknown>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || r.statusText);
  return j as T;
}

export function VehicleIcon({ type, className = "h-6 w-6" }: { type: "car" | "bike"; className?: string }) {
  return type === "car" ? (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M5 17H3v-5l2-5h11l4 5h1v5h-2" />
      <path d="M5 12h15" />
      <circle cx="7.5" cy="17" r="2" />
      <circle cx="16.5" cy="17" r="2" />
      <path d="M9.5 17h5" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <circle cx="5.5" cy="16" r="3.5" />
      <circle cx="18.5" cy="16" r="3.5" />
      <path d="M5.5 16 9 9h5l4.5 7" />
      <path d="M9 9 8 6H5.5M14 9l1.5-3H18" />
      <path d="M10 16h4l-1-4" />
    </svg>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    forming: "bg-white/90 text-amber-800 ring-amber-200",
    bidding: "bg-emerald-50/95 text-emerald-800 ring-emerald-200",
    closed: "bg-slate-100 text-slate-600 ring-slate-200",
  };
  const label: Record<string, string> = { forming: "Forming", bidding: "Open for quotes", closed: "Closed" };
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${map[status]}`}>{label[status] ?? status}</span>;
}

export function Progress({ value, max, className = "" }: { value: number; max: number; className?: string }) {
  const pct = Math.min(100, Math.round((value / max) * 100));
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-slate-200 ${className}`} role="progressbar" aria-valuenow={value} aria-valuemax={max}>
      <div className={`h-full rounded-full ${pct >= 100 ? "bg-emerald-500" : "bg-orange-500"}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}>{children}</div>;
}

/** Saving against the list on-road price; an offer above list is shown as such, never as a negative saving. */
export function savingText(n: number) {
  return n > 0 ? `saves ${rupees(n)}` : n === 0 ? "matches list price" : `${rupees(-n)} above list`;
}
export const savingTone = (n: number) => (n > 0 ? "text-emerald-700" : "text-amber-700");

export function SourceTag({ source }: { source?: string }) {
  if (!source) return null;
  const label: Record<string, string> = { gemini: "✦ Gemini", groq: "✦ Groq", rules: "rule engine", demo: "✦ Demo AI (simulated)" };
  return (
    <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium ${source === "rules" ? "bg-slate-100 text-slate-600" : "bg-violet-100 text-violet-700"}`}>
      {label[source] ?? source}
    </span>
  );
}

/** Where a pool stands relative to its minimum and preferred size. */
export function groupStrength(members: number, min: number, target: number) {
  if (members < min) return { label: `${min - members} more to unlock dealer quotes`, tone: "text-slate-500" };
  if (members < target) return { label: `Dealers can quote now · ${target - members} more for the full group discount`, tone: "text-amber-700" };
  if (members === target) return { label: "Preferred size reached · full group discount", tone: "text-emerald-700" };
  return { label: `Oversubscribed by ${members - target} · extra bargaining power`, tone: "text-emerald-700" };
}

/** Progress bar with ticks for the minimum and preferred sizes. The bar can run past the preferred size. */
export function GroupProgress({ members, min, target, className = "", tall = false }: { members: number; min: number; target: number; className?: string; tall?: boolean }) {
  const scale = Math.max(Math.ceil(target * 1.25), members);
  const pct = (n: number) => `${Math.min(100, (n / scale) * 100)}%`;
  const color = members >= target ? "bg-emerald-500" : members >= min ? "bg-amber-500" : "bg-orange-500";
  return (
    <div className={className}>
      <div className={`relative w-full rounded-full bg-slate-200 ${tall ? "h-3" : "h-2"}`} role="progressbar" aria-valuenow={members} aria-valuemin={0} aria-valuemax={target}>
        <div className={`h-full rounded-full ${color}`} style={{ width: pct(members) }} />
        {[min, target].map((n, i) => (
          <span key={i} className="absolute -top-1 h-[calc(100%+8px)] w-0.5 rounded bg-slate-500/70" style={{ left: pct(n) }} />
        ))}
      </div>
      {tall && (
        <div className="relative mt-1 h-4 text-[11px] text-slate-500">
          <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: pct(min) }}>min {min}</span>
          <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: pct(target) }}>preferred {target}</span>
        </div>
      )}
    </div>
  );
}

export function PoolCard({ p }: { p: PoolSummary }) {
  const g = groupStrength(p.member_count, p.min_size, p.target_size);
  return (
    <Link href={`/pools/${p.id}`} className="group block overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-md">
      <div className="relative">
        <VehiclePhoto vehicle={p.vehicle} rounded="" className="aspect-[16/9] w-full transition duration-300 group-hover:scale-[1.03]" />
        <div className="absolute left-3 top-3"><StatusBadge status={p.status} /></div>
      </div>
      <div className="p-5">
        <h3 className="font-semibold text-slate-900 group-hover:text-orange-700">
          {p.vehicle.brand} {p.vehicle.model}
        </h3>
        <p className="text-sm text-slate-500">
          {p.vehicle.variant} · {p.city.name}
        </p>
        <div className="mt-4 flex items-baseline justify-between text-sm">
          <span className="font-medium text-slate-900">
            {p.member_count} buyers <span className="font-normal text-slate-400">/ {p.target_size} preferred</span>
          </span>
          <span className="text-slate-500">list {lakh(p.list_on_road)}</span>
        </div>
        <GroupProgress members={p.member_count} min={p.min_size} target={p.target_size} className="mt-2" />
        <p className="mt-3 min-h-10 text-sm">
          {p.best_saving !== null ? (
            <span className={`font-medium ${savingTone(p.best_saving)}`}>
              Best group offer {savingText(p.best_saving)} · {p.quote_count} quote{p.quote_count === 1 ? "" : "s"}
            </span>
          ) : (
            <span className={g.tone}>{g.label}</span>
          )}
        </p>
      </div>
    </Link>
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-slate-700">{label}</span>
      {children}
    </label>
  );
}

export const inputCls = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200";
export const btnCls = "inline-flex items-center justify-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50";
export const btnGhostCls = "inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50";

// Remembers which pools this browser has joined (demo stand-in for auth).
export function useMembership(poolId: string) {
  // Pages only render member-specific UI after their data loads, so reading storage at init is hydration-safe.
  const [memberId, setMemberId] = useState<string | null>(() =>
    typeof window === "undefined" ? null : (JSON.parse(localStorage.getItem("mhu_members") || "{}")[poolId] ?? null),
  );
  const save = (id: string) => {
    const all = JSON.parse(localStorage.getItem("mhu_members") || "{}");
    all[poolId] = id;
    localStorage.setItem("mhu_members", JSON.stringify(all));
    setMemberId(id);
  };
  return { memberId, save };
}

/** One random key per browser, standing in for a login: links the same person across pools. */
export function userKey(): string {
  let k = localStorage.getItem("mhu_user");
  if (!k) {
    k = "u_" + Math.random().toString(36).slice(2, 12);
    localStorage.setItem("mhu_user", k);
  }
  return k;
}

export const INTENTS = {
  exploring: { label: "Just exploring", short: "Exploring", cls: "bg-slate-100 text-slate-600", dot: "bg-slate-400" },
  serious: { label: "Serious buyer", short: "Serious", cls: "bg-sky-100 text-sky-800", dot: "bg-sky-500" },
  ready: { label: "Ready to book", short: "Ready to book", cls: "bg-emerald-100 text-emerald-800", dot: "bg-emerald-500" },
} as const;
export type IntentKey = keyof typeof INTENTS;

export function IntentBadge({ intent }: { intent: IntentKey }) {
  const i = INTENTS[intent];
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${i.cls}`}><span className={`h-1.5 w-1.5 rounded-full ${i.dot}`} />{i.short}</span>;
}

/** Stacked bar of how many buyers are exploring / serious / ready. */
export function IntentBar({ intents }: { intents: Record<IntentKey, number> }) {
  const total = intents.exploring + intents.serious + intents.ready || 1;
  const order: IntentKey[] = ["ready", "serious", "exploring"];
  return (
    <div>
      <div className="flex h-2 overflow-hidden rounded-full bg-slate-100">
        {order.map((k) => <div key={k} className={INTENTS[k].dot} style={{ width: `${(intents[k] / total) * 100}%` }} />)}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-x-3 text-xs text-slate-600">
        {order.map((k) => <span key={k}><span className={`mr-1 inline-block h-2 w-2 rounded-full ${INTENTS[k].dot}`} />{intents[k]} {INTENTS[k].short.toLowerCase()}</span>)}
      </div>
    </div>
  );
}
