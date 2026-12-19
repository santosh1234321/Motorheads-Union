"use client";

import Link from "next/link";
import type { PoolDetail } from "@/lib/service";
import { StatusBadge } from "./ui";
import { VehiclePhoto, vehicleCredit } from "./VehiclePhoto";

export type PoolTab = "offers" | "chat" | "book";

/** Vehicle header plus the tab bar shared by a pool's Offers, Group chat and Book together pages. */
export function PoolHeader({ p, tab }: { p: PoolDetail; tab: PoolTab }) {
  const v = p.vehicle;
  const credit = vehicleCredit(v.id);
  const going = p.bookings.reduce((n, b) => n + b.going.length, 0);
  const tabs: { id: PoolTab; label: string; href: string; badge?: string }[] = [
    { id: "offers", label: "Offers", href: `/pools/${p.id}`, badge: p.quotes.length ? String(p.quotes.length) : undefined },
    { id: "chat", label: "Group chat", href: `/pools/${p.id}/chat`, badge: p.posts ? String(p.posts) : undefined },
    { id: "book", label: "Book together", href: `/pools/${p.id}/book`, badge: going ? `${going} in` : undefined },
  ];
  return (
    <>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end">
        <figure className="shrink-0">
          <VehiclePhoto vehicle={v} rounded="rounded-2xl" className={`w-full ${tab === "offers" ? "aspect-[16/10] sm:w-80" : "aspect-[16/10] sm:w-44"}`} />
          {credit && tab === "offers" && <figcaption className="mt-1 text-[10px] text-slate-400">Photo: {credit.author} · {credit.license}</figcaption>}
        </figure>
        <div className="flex-1 pb-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-bold">{v.brand} {v.model}</h1>
            <StatusBadge status={p.status} />
          </div>
          <p className="text-slate-600">
            {v.variant} · {v.fuel} · {v.transmission} · <strong>{p.city.name}</strong> · {p.members.length} buyers · buying within {p.buy_within_days} days
            {p.color_flexible ? " · any colour" : ""}
          </p>
        </div>
      </div>
      <nav className="mt-6 flex gap-1 border-b border-slate-200">
        {tabs.map((t) => (
          <Link
            key={t.id}
            href={t.href}
            className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold ${tab === t.id ? "border-orange-600 text-orange-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}
          >
            {t.label}
            {t.badge && <span className={`rounded-full px-1.5 py-0.5 text-[11px] ${tab === t.id ? "bg-orange-100 text-orange-800" : "bg-slate-100 text-slate-600"}`}>{t.badge}</span>}
          </Link>
        ))}
      </nav>
    </>
  );
}
