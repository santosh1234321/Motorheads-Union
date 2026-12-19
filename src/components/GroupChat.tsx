"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ForumPost, PoolDetail } from "@/lib/service";
import { Card, INTENTS, IntentBadge, IntentBar, type IntentKey, btnCls, inputCls, post, useApi } from "./ui";

const STARTERS = ["Anyone ready to book this week?", "Who has done a test drive?", "Should we all book together for an extra discount?", "Is anyone also in another pool?"];

const time = (s: string) => new Date(s.replace(" ", "T") + "Z").toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** Pool group chat: buyers coordinate with each other, and serious buyers can find each other and move together. */
export function GroupChat({ p, memberId, onChange, tall = false }: { p: PoolDetail; memberId: string | null; onChange: () => void; tall?: boolean }) {
  const { data: posts, reload } = useApi<ForumPost[]>(`/api/pools/${p.id}/forum`);
  const [text, setText] = useState("");
  const [onlySerious, setOnlySerious] = useState(false);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const me = p.members.find((m) => m.id === memberId);

  // Poll so replies from other buyers show up without a refresh.
  useEffect(() => {
    const t = setInterval(reload, 3000);
    return () => clearInterval(t);
  }, [reload]);
  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight, behavior: "smooth" });
  }, [posts?.length]);

  const shown = (posts ?? []).filter((x) => !onlySerious || x.kind === "system" || x.intent === "serious" || x.intent === "ready");

  async function send(body: string) {
    if (!body.trim() || !memberId) return;
    setBusy(true);
    try {
      await post(`/api/pools/${p.id}/forum`, { member_id: memberId, body });
      setText("");
      reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="!p-0 overflow-hidden" >
      <div className="border-b border-slate-200 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold" id="group-chat">Pool group chat</h2>
            <p className="text-sm text-slate-500">Talk with the other {p.members.length - (me ? 1 : 0)} buyers: share test-drive notes, compare options, and book together when the time is right.</p>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={onlySerious} onChange={(e) => setOnlySerious(e.target.checked)} className="accent-orange-600" />
            Serious &amp; ready only
          </label>
        </div>
        <div className="mt-4"><IntentBar intents={p.intents} /></div>
        {p.intents.ready >= 3 && (
          <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
            <strong>{p.intents.ready} buyers are ready to book.</strong> Booking in the same week gives the group extra leverage. Agree on a date here, then tell your chosen dealer.
          </p>
        )}
      </div>

      <div ref={box} className={`${tall ? "h-[55vh] min-h-[360px]" : "max-h-[420px]"} space-y-3 overflow-y-auto bg-slate-50 p-5`}>
        {!posts && <p className="text-sm text-slate-400">Loading…</p>}
        {posts && shown.length === 0 && <p className="text-sm text-slate-400">No messages yet. Say hi!</p>}
        {shown.map((x) =>
          x.kind === "system" ? (
            <p key={x.id} className="text-center text-xs text-slate-500">— {x.body} —</p>
          ) : (
            <div key={x.id} className={`flex ${x.member_id === memberId ? "justify-end" : ""}`}>
              <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 shadow-sm ${x.member_id === memberId ? "bg-orange-600 text-white" : "bg-white"}`}>
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="font-semibold">{x.member_id === memberId ? "You" : x.name}</span>
                  {x.intent && <IntentBadge intent={x.intent} />}
                  {x.also_in.length > 0 && <span className={`rounded-full px-2 py-0.5 text-[11px] ${x.member_id === memberId ? "bg-white/20" : "bg-violet-100 text-violet-800"}`}>also in {x.also_in.join(", ")} pool</span>}
                </div>
                <p className="mt-1 whitespace-pre-wrap text-sm">{x.body}</p>
                <p className={`mt-1 text-[10px] ${x.member_id === memberId ? "text-white/70" : "text-slate-400"}`}>{time(x.created_at)}</p>
              </div>
            </div>
          ),
        )}
      </div>

      <div className="border-t border-slate-200 p-5">
        {me ? (
          <>
            <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-slate-600">I&apos;m</span>
              {(Object.keys(INTENTS) as IntentKey[]).map((k) => (
                <button
                  key={k}
                  onClick={async () => { await post(`/api/pools/${p.id}/intent`, { member_id: memberId, intent: k }); onChange(); reload(); }}
                  className={`rounded-full border px-3 py-1 text-xs font-medium ${me.intent === k ? INTENTS[k].cls + " border-transparent ring-2 ring-orange-300" : "border-slate-300 text-slate-600 hover:bg-slate-50"}`}
                >
                  {INTENTS[k].label}
                </button>
              ))}
              <Link href="/me" className="ml-auto text-xs font-medium text-orange-700 hover:underline">My pools →</Link>
            </div>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send(text); }}>
              <input className={inputCls} value={text} onChange={(e) => setText(e.target.value)} placeholder="Message the group…" />
              <button className={btnCls} disabled={busy || !text.trim()}>Send</button>
            </form>
            <div className="mt-2 flex flex-wrap gap-2">
              {STARTERS.map((s) => (
                <button key={s} onClick={() => send(s)} className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700 hover:bg-slate-200">{s}</button>
              ))}
            </div>
          </>
        ) : (
          <p className="rounded-xl bg-orange-50 p-4 text-sm text-orange-900">Join this pool to post in the group chat. Anyone can read along.</p>
        )}
      </div>
    </Card>
  );
}
