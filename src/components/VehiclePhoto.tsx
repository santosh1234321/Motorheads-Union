import credits from "@/lib/vehicle-images.json";
import type { Vehicle } from "@/lib/pricing";
import { VehicleIcon } from "./ui";

type Credit = { src: string; title: string; author: string; license: string; source: string };
const CREDITS = credits as Record<string, Credit>;

export function vehicleCredit(id: string): Credit | undefined {
  return CREDITS[id];
}

/** Freely licensed photo from Wikimedia Commons, or a styled placeholder when none exists. */
export function VehiclePhoto({ vehicle, className = "", rounded = "rounded-xl" }: { vehicle: Pick<Vehicle, "id" | "type" | "brand" | "model">; className?: string; rounded?: string }) {
  const c = CREDITS[vehicle.id];
  if (!c)
    return (
      <div className={`flex items-center justify-center bg-gradient-to-br ${vehicle.type === "car" ? "from-sky-50 to-sky-100 text-sky-700" : "from-orange-50 to-orange-100 text-orange-700"} ${rounded} ${className}`}>
        <VehicleIcon type={vehicle.type} className="h-1/3 w-1/3" />
      </div>
    );
  return (
    // Plain <img>: local static files, no optimisation server needed.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={c.src}
      alt={`${vehicle.brand} ${vehicle.model}`}
      title={`Photo: ${c.author} · ${c.license} · Wikimedia Commons`}
      loading="lazy"
      className={`bg-slate-100 object-cover ${rounded} ${className}`}
    />
  );
}
