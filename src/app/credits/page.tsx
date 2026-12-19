import credits from "@/lib/vehicle-images.json";
import vehiclesSeed from "@/lib/vehicle-names.json";

export const metadata = { title: "Photo credits · Motorheads Union" };

export default function Credits() {
  const names = vehiclesSeed as Record<string, string>;
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-3xl font-bold">Photo credits</h1>
      <p className="mt-2 text-slate-600">
        Vehicle photos come from Wikimedia Commons under free licences. They are shown with attribution, and each links to its source page.
      </p>
      <ul className="mt-6 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
        {Object.entries(credits).map(([id, c]) => (
          <li key={id} className="flex items-center gap-4 p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={c.src} alt="" className="h-14 w-20 rounded-lg object-cover" />
            <div className="min-w-0 text-sm">
              <p className="font-medium">{names[id] ?? id}</p>
              <p className="truncate text-slate-500">
                <a href={c.source} target="_blank" rel="noreferrer" className="underline hover:text-orange-700">{c.title}</a> · {c.author} · {c.license}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
