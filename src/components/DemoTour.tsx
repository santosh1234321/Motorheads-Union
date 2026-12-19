"use client";

import Link from "next/link";
import { useState } from "react";

const STEPS: { title: string; detail: string; href: string }[] = [
  { title: "Search in plain English", detail: "Try “a bike under 2.5 lakh in Mumbai” on the home page.", href: "/" },
  { title: "Join a pool", detail: "Open the Creta pool and join as a Serious buyer.", href: "/pools/p_creta-sxo_mumbai" },
  { title: "Ask the deal advisor", detail: "Tap a suggested question under the offers.", href: "/pools/p_creta-sxo_mumbai" },
  { title: "Run negotiation round 2", detail: "Draft a counter-offer, then simulate the dealers' responses.", href: "/pools/p_creta-sxo_mumbai" },
  { title: "Contact a dealer", detail: "Message, request a callback or book a test drive. The dealer replies in a few seconds.", href: "/pools/p_creta-sxo_mumbai" },
  { title: "Talk to the group", detail: "Post in the pool group chat; another buyer answers. Filter to serious buyers.", href: "/pools/p_creta-sxo_mumbai/chat" },
  { title: "Book together", detail: "RSVP to the group booking day, or propose your own.", href: "/pools/p_creta-sxo_mumbai/book" },
  { title: "Compare your pools", detail: "View as a demo buyer who's deciding between two models.", href: "/me" },
  { title: "Unlock a forming pool", detail: "Simulate buyers joining the Seltos pool until dealers start quoting.", href: "/pools/p_seltos-htx_chennai" },
  { title: "Be the dealer", detail: "Pick Marine Drive Motors, answer buyer messages and send a quote.", href: "/dealer" },
];

/** Floating checklist that walks someone through the demo. */
export function DemoTour() {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<number[]>([]);
  return (
    <div className="fixed bottom-5 right-5 z-40">
      {open && (
        <div className="mb-3 w-80 rounded-2xl border border-violet-200 bg-white p-4 shadow-xl">
          <div className="flex items-center justify-between">
            <p className="font-bold">Demo tour</p>
            <span className="text-xs text-slate-500">{done.length}/{STEPS.length}</span>
          </div>
          <p className="text-xs text-slate-500">Everything is simulated: no API keys, no real dealers, no payments.</p>
          <ol className="mt-3 max-h-[60vh] space-y-1 overflow-y-auto">
            {STEPS.map((s, i) => (
              <li key={i}>
                <Link
                  href={s.href}
                  onClick={() => setDone((d) => (d.includes(i) ? d : [...d, i]))}
                  className="flex gap-3 rounded-lg p-2 hover:bg-violet-50"
                >
                  <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${done.includes(i) ? "bg-emerald-500 text-white" : "bg-violet-100 text-violet-800"}`}>{done.includes(i) ? "✓" : i + 1}</span>
                  <span>
                    <span className="block text-sm font-medium text-slate-900">{s.title}</span>
                    <span className="block text-xs text-slate-500">{s.detail}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      )}
      <button onClick={() => setOpen(!open)} className="ml-auto flex items-center gap-2 rounded-full bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white shadow-lg hover:bg-violet-800">
        {open ? "Close tour" : "▶ Demo tour"}
      </button>
    </div>
  );
}
