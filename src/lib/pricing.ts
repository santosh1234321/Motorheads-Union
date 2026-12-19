// Indicative on-road pricing + quote analysis. All numbers are demo estimates,
// not official RTO / insurer rates.

export const CATEGORIES = [
  "ex_showroom",
  "rto",
  "insurance",
  "tcs",
  "fastag",
  "registration",
  "accessories",
  "extended_warranty",
  "handling",
  "discount",
  "other",
] as const;
export type Category = (typeof CATEGORIES)[number];

export type LineItem = { label: string; amount: number; category: Category; mandatory_claimed?: boolean };
export type Freebie = { item: string; value: number };

export type Vehicle = {
  id: string;
  type: "car" | "bike";
  brand: string;
  model: string;
  variant: string;
  body: string;
  fuel: string;
  transmission: string;
  ex_showroom: number;
  tagline: string | null;
};
export type City = { id: string; name: string; state: string; car_road_tax: number; bike_road_tax: number };

export type Benchmark = {
  ex_showroom: number;
  rto: number;
  insurance: number;
  tcs: number;
  fastag: number;
  registration: number;
  total: number;
};

/** What a fair, padding-free on-road price looks like before any discount. */
export function benchmark(v: Vehicle, c: City): Benchmark {
  const ex = v.ex_showroom;
  const isCar = v.type === "car";
  const evFactor = v.fuel === "electric" ? 0.1 : 1; // most states heavily discount EV road tax
  const rto = Math.round(ex * (isCar ? c.car_road_tax : c.bike_road_tax) * evFactor);
  const insurance = Math.round(isCar ? Math.max(25000, ex * 0.032) : Math.max(6000, ex * 0.045));
  const tcs = ex > 1000000 ? Math.round(ex * 0.01) : 0;
  const fastag = isCar ? 600 : 0;
  const registration = isCar ? 1500 : 800; // HSRP, smart card, hypothecation etc.
  return { ex_showroom: ex, rto, insurance, tcs, fastag, registration, total: ex + rto + insurance + tcs + fastag + registration };
}

export type Flag = { severity: "high" | "medium" | "info"; title: string; detail: string; avoidable: number };

export type Analysis = {
  payable: number; // what the dealer asks you to pay
  discount: number; // absolute value of discount lines
  freebie_value: number;
  tcs: number;
  true_cost: number; // payable - TCS (claimable as tax credit) - freebie value
  avoidable: number; // money you can likely push back on
  best_case: number; // true_cost - avoidable
  saving_vs_list: number; // vs. benchmark on-road with no discount
  flags: Flag[];
};

const fmt = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

export function analyzeQuote(items: LineItem[], freebies: Freebie[], bm: Benchmark): Analysis {
  const sum = (cat: Category) => items.filter((i) => i.category === cat).reduce((s, i) => s + i.amount, 0);
  const payable = items.reduce((s, i) => s + i.amount, 0);
  const discount = Math.abs(sum("discount"));
  const freebie_value = freebies.reduce((s, f) => s + f.value, 0);
  const tcs = sum("tcs");
  const flags: Flag[] = [];

  const handling = sum("handling");
  if (handling > 0) {
    flags.push({
      severity: "high",
      title: `Handling / logistics charges: ${fmt(handling)}`,
      detail:
        "Several state transport departments have said dealers shouldn't charge handling fees on top of ex-showroom. Ask for it to be waived.",
      avoidable: handling,
    });
  }

  const insurance = sum("insurance");
  if (insurance > bm.insurance * 1.15) {
    const excess = Math.round(insurance - bm.insurance);
    flags.push({
      severity: "medium",
      title: `Insurance ${fmt(excess)} above estimate`,
      detail: `Quoted ${fmt(insurance)} vs ~${fmt(bm.insurance)} typical. You can buy insurance from any insurer; dealers can't force theirs.`,
      avoidable: excess,
    });
  }

  for (const acc of items.filter((i) => i.category === "accessories" && i.amount > 0)) {
    flags.push({
      severity: acc.mandatory_claimed ? "high" : "medium",
      title: `${acc.mandatory_claimed ? "\"Mandatory\" " : ""}accessories: ${fmt(acc.amount)}`,
      detail: acc.mandatory_claimed
        ? "Accessory packs are optional. A dealer can't make them a condition of sale."
        : "Optional. Dealer accessories usually cost more than the same parts outside.",
      avoidable: acc.amount,
    });
  }

  const rto = sum("rto");
  if (rto > bm.rto * 1.05 && rto - bm.rto > 1000) {
    flags.push({
      severity: "medium",
      title: `RTO ${fmt(rto - bm.rto)} higher than computed`,
      detail: `Road tax for this city should be about ${fmt(bm.rto)}. Ask for the RTO receipt breakdown.`,
      avoidable: Math.round(rto - bm.rto),
    });
  }

  const ew = sum("extended_warranty");
  if (ew > 0) {
    flags.push({
      severity: "info",
      title: `Extended warranty: ${fmt(ew)}`,
      detail: "Useful for some buyers, but optional. Remove it if you don't want it.",
      avoidable: 0,
    });
  }

  if (tcs > 0) {
    flags.push({
      severity: "info",
      title: `TCS ${fmt(tcs)} is claimable`,
      detail: "Tax collected at source (1% above ₹10L) is adjusted against your income tax, so it isn't a real cost.",
      avoidable: 0,
    });
  }

  const avoidable = flags.reduce((s, f) => s + f.avoidable, 0);
  const true_cost = payable - tcs - freebie_value;
  return {
    payable,
    discount,
    freebie_value,
    tcs,
    true_cost,
    avoidable,
    best_case: true_cost - avoidable,
    saving_vs_list: bm.total - tcs - true_cost,
    flags,
  };
}

export const rupees = fmt;
export function lakh(n: number): string {
  if (n < 1000000) return fmt(n); // under ₹10L, exact rupees matter (bikes differ by a few thousand)
  if (n >= 100000) return `₹${(n / 100000).toFixed(2).replace(/\.?0+$/, "")}L`;
  return `₹${Math.round(n / 1000)}k`;
}
