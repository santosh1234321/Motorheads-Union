"use client";

import { useEffect, useRef, useState } from "react";
import type { Dealer, Message } from "@/lib/service";
import { btnCls, btnGhostCls, inputCls, post } from "./ui";

type Mode = "message" | "callback" | "test_drive";

/** Chat between one buyer and one dealer about one pool. Used by buyers (pool page) and dealers (portal inbox). */
export function Thread({ poolId, dealerId, memberId, as, onSent }: { poolId: string; dealerId: string; memberId: string; as: "buyer" | "dealer"; onSent?: () => void }) {
  const [msgs, setMsgs] = useState<Message[] | null>(null);
  const [text, setText] = useState("");
  const [mode, setMode] = useState<Mode>("message");
  const [phone, setPhone] = useState("");
  const [date, setDate] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    const load = () =>
      fetch(`/api/messages?pool_id=${poolId}&dealer_id=${dealerId}&member_id=${memberId}&as=${as}`, { cache: "no-store" })
        .then((r) => r.json())
        .then((j) => live && setMsgs(j));
    load();
    const t = setInterval(load, 5000); // light polling keeps both sides in sync without websockets
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [poolId, dealerId, memberId, as, version]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" }); // block body: newer browsers return a Promise here
  }, [msgs?.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    const body =
      mode === "callback" ? text.trim() || "Please call me back about this offer." : mode === "test_drive" ? text.trim() || "I'd like to book a test drive." : text.trim();
    if (!body) return;
    if (mode === "callback" && !/^[+\d][\d\s-]{7,}$/.test(phone)) return setErr("Enter a phone number for the callback.");
    if (mode === "test_drive" && !date) return setErr("Pick a preferred date.");
    try {
      await post("/api/messages", {
        pool_id: poolId, dealer_id: dealerId, member_id: memberId, sender: as, kind: mode, body,
        meta: mode === "callback" ? { phone } : mode === "test_drive" ? { date } : null,
      });
      setText("");
      setMode("message");
      setVersion((v) => v + 1);
      onSent?.();
    } catch (e2) {
      setErr((e2 as Error).message);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-2 overflow-y-auto rounded-xl bg-slate-50 p-3">
        {msgs?.length === 0 && <p className="py-6 text-center text-sm text-slate-500">{as === "buyer" ? "No messages yet. Say hi, ask about colours or stock, or book a test drive." : "No messages."}</p>}
        {msgs?.map((m) => {
          const mine = m.sender === as;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${mine ? "rounded-br-sm bg-orange-600 text-white" : "rounded-bl-sm bg-white text-slate-800 ring-1 ring-slate-200"}`}>
                {m.kind !== "message" && (
                  <p className={`mb-1 text-[11px] font-semibold uppercase tracking-wide ${mine ? "text-orange-100" : "text-orange-700"}`}>
                    {m.kind === "callback" ? `📞 Callback request · ${m.meta?.phone ?? ""}` : `🗓 Test drive · ${m.meta?.date ?? ""}`}
                  </p>
                )}
                <p className="whitespace-pre-wrap">{m.body}</p>
                <p className={`mt-1 text-[10px] ${mine ? "text-orange-100" : "text-slate-400"}`}>{new Date(m.created_at.replace(" ", "T") + "Z").toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</p>
              </div>
            </div>
          );
        })}
        <div ref={end} />
      </div>

      <form onSubmit={send} className="mt-3 space-y-2">
        {as === "buyer" && (
          <div className="flex gap-1.5 text-xs">
            {([["message", "Message"], ["callback", "Request callback"], ["test_drive", "Book test drive"]] as const).map(([k, l]) => (
              <button type="button" key={k} onClick={() => setMode(k)} className={`rounded-full px-3 py-1 font-medium ${mode === k ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>
                {l}
              </button>
            ))}
          </div>
        )}
        {mode === "callback" && <input className={inputCls} placeholder="Your phone number (shared only with this dealer)" value={phone} onChange={(e) => setPhone(e.target.value)} />}
        {mode === "test_drive" && <input type="date" className={inputCls} value={date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} />}
        <div className="flex gap-2">
          <input className={inputCls} value={text} onChange={(e) => setText(e.target.value)} placeholder={mode === "message" ? "Type a message…" : "Add a note (optional)"} />
          <button className={btnCls}>Send</button>
        </div>
        {err && <p className="text-xs text-red-600">{err}</p>}
      </form>
    </div>
  );
}

/** Slide-over for a buyer to contact a dealer: contact card + chat. */
export function ContactPanel({ dealer, poolId, memberId, vehicleName, onClose }: { dealer: Dealer; poolId: string; memberId: string | null; vehicleName: string; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40" onClick={onClose} role="dialog" aria-modal aria-label={`Contact ${dealer.name}`}>
      <div className="flex h-full w-full max-w-md flex-col bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-orange-700">Contact dealer · {vehicleName}</p>
            <h2 className="text-xl font-bold">{dealer.name}</h2>
            <p className="text-sm text-slate-500">★ {dealer.rating} · {dealer.deals_closed} deals · usually replies in ~{dealer.reply_hours}h</p>
          </div>
          <button onClick={onClose} className={btnGhostCls + " px-2.5 py-1"} aria-label="Close">✕</button>
        </div>
        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-xl border border-slate-200 p-3 text-sm">
          <dt className="text-slate-500">Showroom</dt>
          <dd>{dealer.address}</dd>
          <dt className="text-slate-500">Hours</dt>
          <dd>{dealer.hours}</dd>
          <dt className="text-slate-500">Email</dt>
          <dd>{dealer.email}</dd>
          <dt className="text-slate-500">Sells</dt>
          <dd>{dealer.brands.join(", ")} {dealer.vehicle_type === "car" ? "cars" : "bikes"}</dd>
        </dl>
        <p className="mt-2 text-xs text-slate-500">Your phone number stays private unless you request a callback.</p>
        <div className="mt-4 min-h-0 flex-1">
          {memberId ? (
            <Thread poolId={poolId} dealerId={dealer.id} memberId={memberId} as="buyer" />
          ) : (
            <p className="rounded-xl bg-orange-50 p-4 text-sm text-orange-900">Join this pool to message dealers, request a callback or book a test drive.</p>
          )}
        </div>
      </div>
    </div>
  );
}
