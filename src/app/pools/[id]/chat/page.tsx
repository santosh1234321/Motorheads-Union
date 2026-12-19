"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { GroupChat } from "@/components/GroupChat";
import { PoolHeader } from "@/components/PoolHeader";
import { Card, INTENTS, IntentBar, type IntentKey, useApi, useMembership } from "@/components/ui";
import type { PoolDetail } from "@/lib/service";

export default function PoolChatPage() {
  const { id } = useParams<{ id: string }>();
  const { data: p, error, reload } = useApi<PoolDetail>(`/api/pools/${id}`);
  const { memberId } = useMembership(id);
  if (error) return <p className="p-10 text-red-600">{error}</p>;
  if (!p) return <p className="p-10 text-slate-500">Loading…</p>;
  const me = p.members.find((m) => m.id === memberId);
  const next = p.bookings[0];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <PoolHeader p={p} tab="chat" />
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_300px]">
        <GroupChat p={p} memberId={me ? memberId : null} onChange={reload} tall />

        <aside className="space-y-6">
          {!me && (
            <Card className="border-orange-200 bg-orange-50 text-sm text-orange-900">
              You&apos;re reading as a guest. <Link href={`/pools/${id}`} className="font-semibold underline">Join the pool</Link> to post and to show where you stand.
            </Card>
          )}

          <Card>
            <h3 className="font-semibold">Next group booking</h3>
            {next ? (
              <>
                <p className="mt-2 text-lg font-bold">{new Date(next.day).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" })}</p>
                <p className="text-sm text-slate-600">{next.dealer_name ?? "Dealer to be decided"} · {next.going.length} buyers in</p>
              </>
            ) : (
              <p className="mt-2 text-sm text-slate-500">No date proposed yet. Serious buyers who book the same week get more leverage.</p>
            )}
            <Link href={`/pools/${id}/book`} className="mt-3 inline-block text-sm font-semibold text-orange-700 hover:underline">Book together →</Link>
          </Card>

          <Card>
            <h3 className="font-semibold">Who&apos;s here</h3>
            <div className="mt-3"><IntentBar intents={p.intents} /></div>
            {(["ready", "serious", "exploring"] as IntentKey[]).map((k) => {
              const people = p.members.filter((m) => m.intent === k);
              if (!people.length) return null;
              return (
                <div key={k} className="mt-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{INTENTS[k].label} · {people.length}</p>
                  <ul className="mt-1.5 flex flex-wrap gap-1.5">
                    {people.map((m) => (
                      <li key={m.id} className={`rounded-full px-2.5 py-1 text-xs ${m.id === memberId ? "bg-orange-600 text-white" : INTENTS[k].cls}`}>
                        {m.id === memberId ? "You" : m.name}{m.trade_in ? " ⇄" : ""}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
            <p className="mt-4 text-xs text-slate-500">⇄ = has a vehicle to exchange</p>
          </Card>
        </aside>
      </div>
    </div>
  );
}
