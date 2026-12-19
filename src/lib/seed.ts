import type { DatabaseSync } from "node:sqlite";
import { benchmark, type City, type Freebie, type LineItem, type Vehicle } from "./pricing";

// Demo data. Vehicle prices are indicative ex-showroom figures; every dealer is fictional.

const CITIES: City[] = [
  { id: "mumbai", name: "Mumbai", state: "Maharashtra", car_road_tax: 0.12, bike_road_tax: 0.11 },
  { id: "pune", name: "Pune", state: "Maharashtra", car_road_tax: 0.12, bike_road_tax: 0.11 },
  { id: "bengaluru", name: "Bengaluru", state: "Karnataka", car_road_tax: 0.18, bike_road_tax: 0.18 },
  { id: "delhi", name: "Delhi", state: "Delhi", car_road_tax: 0.1, bike_road_tax: 0.08 },
  { id: "hyderabad", name: "Hyderabad", state: "Telangana", car_road_tax: 0.14, bike_road_tax: 0.12 },
  { id: "chennai", name: "Chennai", state: "Tamil Nadu", car_road_tax: 0.15, bike_road_tax: 0.12 },
];

const V = (
  id: string, type: "car" | "bike", brand: string, model: string, variant: string,
  body: string, fuel: string, transmission: string, ex: number, tagline: string,
): Vehicle => ({ id, type, brand, model, variant, body, fuel, transmission, ex_showroom: ex, tagline });

const VEHICLES: Vehicle[] = [
  // Cars
  V("creta-sxo", "car", "Hyundai", "Creta", "SX(O) 1.5 Petrol IVT", "suv", "petrol", "automatic", 1799000, "The default family SUV"),
  V("nexon-creative", "car", "Tata", "Nexon", "Creative+ S 1.2 Turbo", "suv", "petrol", "manual", 1199000, "5-star safety, compact size"),
  V("brezza-zxi", "car", "Maruti Suzuki", "Brezza", "ZXi+ AT", "suv", "petrol", "automatic", 1295000, "Low running costs, easy to maintain"),
  V("seltos-htx", "car", "Kia", "Seltos", "HTX 1.5 Petrol", "suv", "petrol", "manual", 1549000, "Feature-loaded mid-size SUV"),
  V("xuv3xo-ax7", "car", "Mahindra", "XUV 3XO", "AX7 L Turbo AT", "suv", "petrol", "automatic", 1499000, "Panoramic roof, ADAS"),
  V("thar-roxx", "car", "Mahindra", "Thar Roxx", "MX5 Diesel 4x2", "suv", "diesel", "manual", 1649000, "5-door lifestyle off-roader"),
  V("swift-zxi", "car", "Maruti Suzuki", "Swift", "ZXi AMT", "hatchback", "petrol", "automatic", 849000, "First-car favourite"),
  V("city-v", "car", "Honda", "City", "V CVT", "sedan", "petrol", "automatic", 1399000, "Comfortable, refined sedan"),
  V("hycross-vx", "car", "Toyota", "Innova Hycross", "VX Hybrid 7S", "mpv", "hybrid", "automatic", 2649000, "Big family, strong hybrid"),
  V("punch-ev", "car", "Tata", "Punch.ev", "Empowered+ LR", "suv", "electric", "automatic", 1329000, "City EV, ~300 km real range"),
  // Bikes
  V("classic-350", "bike", "Royal Enfield", "Classic 350", "Dark Series", "cruiser", "petrol", "manual", 229000, "The thump everyone wants"),
  V("hunter-350", "bike", "Royal Enfield", "Hunter 350", "Metro Rebel", "roadster", "petrol", "manual", 174000, "Light, nimble city RE"),
  V("himalayan-450", "bike", "Royal Enfield", "Himalayan 450", "Kamet White", "adventure", "petrol", "manual", 298000, "Weekend Ladakh dreams"),
  V("duke-390", "bike", "KTM", "390 Duke", "Standard", "naked", "petrol", "manual", 297000, "Sharp, quick street bike"),
  V("ns200", "bike", "Bajaj", "Pulsar NS200", "ABS", "naked", "petrol", "manual", 159000, "Performance on a budget"),
  V("apache-310", "bike", "TVS", "Apache RTR 310", "BTO Dynamic", "naked", "petrol", "manual", 275000, "Feature-packed naked bike"),
  V("r15-v4", "bike", "Yamaha", "R15 V4", "M", "sport", "petrol", "manual", 198000, "Track DNA, college favourite"),
  V("cb350", "bike", "Honda", "CB350 H'ness", "DLX Pro", "cruiser", "petrol", "manual", 219000, "Smooth, reliable classic"),
  V("speed-400", "bike", "Triumph", "Speed 400", "Standard", "roadster", "petrol", "manual", 246000, "Premium modern classic"),
  V("ather-450x", "bike", "Ather", "450X", "2.9 kWh", "scooter", "electric", "automatic", 149000, "Fast, connected e-scooter"),
];

const BRAND_GROUPS: Record<string, string[]> = {
  multiCar: ["Hyundai", "Kia", "Honda", "Toyota"],
  indianCar: ["Tata", "Mahindra", "Maruti Suzuki"],
  re: ["Royal Enfield", "Triumph"],
  multiBike: ["KTM", "Bajaj", "TVS", "Yamaha", "Honda", "Ather"],
};

// [name, area, group, rating]
const DEALERS: Record<string, [string, string, keyof typeof BRAND_GROUPS, number][]> = {
  mumbai: [
    ["Marine Drive Motors", "Churchgate", "multiCar", 4.4],
    ["Andheri Auto World", "Andheri East", "indianCar", 4.1],
    ["Thane Wheels", "Thane West", "multiCar", 3.9],
    ["Powai Car Point", "Powai", "indianCar", 4.3],
    ["Bandra Bikers", "Bandra West", "re", 4.6],
    ["Dadar Moto Hub", "Dadar", "multiBike", 4.2],
    ["Borivali Two Wheels", "Borivali", "re", 4.0],
    ["Kurla Auto Plaza", "Kurla", "multiCar", 4.0],
    ["Navi Mumbai Motors", "Vashi", "multiCar", 4.2],
    ["Ghatkopar Riders", "Ghatkopar", "re", 4.1],
    ["Malad Moto Mart", "Malad", "multiBike", 4.3],
  ],
  pune: [
    ["Deccan Motors", "Deccan Gymkhana", "multiCar", 4.2],
    ["Hinjewadi Autos", "Hinjewadi", "indianCar", 4.0],
    ["Koregaon Car Studio", "Koregaon Park", "indianCar", 4.5],
    ["Wakad Motors", "Wakad", "indianCar", 3.9],
    ["Kothrud Moto", "Kothrud", "re", 4.4],
    ["Baner Bike Garage", "Baner", "multiBike", 4.1],
  ],
  bengaluru: [
    ["Indiranagar Motors", "Indiranagar", "multiCar", 4.3],
    ["Whitefield Wheels", "Whitefield", "indianCar", 4.0],
    ["Jayanagar Auto House", "Jayanagar", "indianCar", 4.4],
    ["Koramangala Moto", "Koramangala", "re", 4.7],
    ["Hebbal Highway Moto", "Hebbal", "re", 4.2],
    ["Malleshwaram Bikes", "Malleshwaram", "re", 4.0],
    ["HSR Riders Hub", "HSR Layout", "multiBike", 4.2],
  ],
  delhi: [
    ["Connaught Cars", "Connaught Place", "multiCar", 4.1],
    ["Dwarka Drive", "Dwarka", "indianCar", 4.2],
    ["Karol Bagh Bikes", "Karol Bagh", "re", 4.3],
    ["Saket Moto Point", "Saket", "multiBike", 4.0],
  ],
  hyderabad: [
    ["Banjara Motors", "Banjara Hills", "multiCar", 4.2],
    ["HiTech City Autos", "Madhapur", "indianCar", 4.4],
    ["Gachibowli Riders", "Gachibowli", "re", 4.5],
    ["Kukatpally Bike Bazaar", "Kukatpally", "multiBike", 3.9],
  ],
  chennai: [
    ["Anna Salai Motors", "Anna Salai", "multiCar", 4.3],
    ["OMR Wheels", "OMR", "indianCar", 4.1],
    ["T Nagar Two-Wheelers", "T Nagar", "re", 4.4],
    ["Velachery Moto", "Velachery", "multiBike", 4.0],
  ],
};

const FIRST = ["Aarav", "Priya", "Rohan", "Sneha", "Vikram", "Ananya", "Karthik", "Neha", "Arjun", "Divya", "Siddharth", "Meera", "Rahul", "Pooja", "Aditya", "Kavya", "Nikhil", "Isha", "Varun", "Tanvi", "Harsh", "Riya", "Manish", "Shruti", "Yash", "Aisha", "Pranav", "Lakshmi", "Omkar", "Fatima"];
const LAST = ["Sharma", "Patil", "Iyer", "Reddy", "Khan", "Nair", "Gupta", "Deshmukh", "Rao", "Menon", "Joshi", "Singh", "Kulkarni", "Das", "Pillai"];

/** Dealers may start quoting at half the preferred size (never below 3). */
export const minSizeFor = (target: number) => Math.max(3, Math.ceil(target * 0.5));

// [vehicleId, cityId, preferred size, members]. Status follows from the minimum size.
const POOLS: [string, string, number, number][] = [
  ["creta-sxo", "mumbai", 20, 23],
  ["classic-350", "mumbai", 15, 15],
  ["nexon-creative", "pune", 12, 12],
  ["himalayan-450", "bengaluru", 10, 10],
  ["thar-roxx", "hyderabad", 10, 7],
  ["hunter-350", "pune", 15, 11],
  ["duke-390", "bengaluru", 10, 6],
  ["brezza-zxi", "delhi", 15, 9],
  ["seltos-htx", "chennai", 12, 4],
  ["r15-v4", "chennai", 15, 13],
  ["xuv3xo-ax7", "mumbai", 12, 5],
  ["apache-310", "hyderabad", 10, 3],
  ["swift-zxi", "bengaluru", 20, 14],
  ["speed-400", "delhi", 10, 8],
  ["punch-ev", "pune", 10, 4],
  ["cb350", "mumbai", 12, 12],
];

// Each dealer has a negotiating "style" so seeded quotes look different.
type Style = { disc: number; handling: number; insMarkup: number; acc: number; accMandatory: boolean; ew: number; freebies: Freebie[]; wait: number };

function styleFor(seedNum: number, isCar: boolean): Style {
  const s = seedNum % 4;
  const k = isCar ? 1 : 0.08;
  if (s === 0) return { disc: 0.035, handling: 0, insMarkup: 1.0, acc: 0, accMandatory: false, ew: 0, freebies: [{ item: isCar ? "3M floor mats + seat covers" : "Riding gloves", value: Math.round(4500 * k * (isCar ? 1 : 25)) }], wait: isCar ? 4 : 2 };
  if (s === 1) return { disc: 0.05, handling: Math.round(18500 * k), insMarkup: 1.35, acc: Math.round(32000 * k), accMandatory: true, ew: 0, freebies: [], wait: isCar ? 2 : 1 };
  if (s === 2) return { disc: 0.025, handling: 0, insMarkup: 1.1, acc: 0, accMandatory: false, ew: Math.round(14500 * k), freebies: [{ item: isCar ? "1st service free + ceramic coating" : "Crash guard + 1st service free", value: Math.round(9000 * k * (isCar ? 1 : 3)) }], wait: isCar ? 6 : 3 };
  return { disc: 0.04, handling: Math.round(9500 * k), insMarkup: 1.2, acc: Math.round(15000 * k), accMandatory: false, ew: 0, freebies: [], wait: isCar ? 3 : 2 };
}

/** Bigger groups earn bigger discounts: 50% of the dealer's usual group discount at half size, up to 115% when oversubscribed. */
export const groupFactor = (members: number, target: number) => Math.min(1.15, Math.max(0.5, members / target));

export function buildQuoteItems(v: Vehicle, c: City, st: Style, factor = 1): LineItem[] {
  const bm = benchmark(v, c);
  const items: LineItem[] = [
    { label: "Ex-showroom price", amount: bm.ex_showroom, category: "ex_showroom" },
    { label: `RTO / road tax (${c.state})`, amount: bm.rto, category: "rto" },
    { label: "Insurance (1yr OD + 3/5yr TP)", amount: Math.round(bm.insurance * st.insMarkup), category: "insurance" },
  ];
  if (bm.tcs) items.push({ label: "TCS @1%", amount: bm.tcs, category: "tcs" });
  if (bm.fastag) items.push({ label: "FASTag", amount: bm.fastag, category: "fastag" });
  items.push({ label: "HSRP + registration", amount: bm.registration, category: "registration" });
  if (st.handling) items.push({ label: "Handling & logistics", amount: st.handling, category: "handling" });
  if (st.acc) items.push({ label: st.accMandatory ? "Accessories kit (mandatory)" : "Accessories pack", amount: st.acc, category: "accessories", mandatory_claimed: st.accMandatory });
  if (st.ew) items.push({ label: "Extended warranty (2 yr)", amount: st.ew, category: "extended_warranty" });
  items.push({ label: "Group deal discount", amount: -Math.round((bm.ex_showroom * st.disc * factor) / 500) * 500, category: "discount" });
  return items;
}

export function renderQuoteText(dealer: string, v: Vehicle, items: LineItem[], freebies: Freebie[], wait: number): string {
  const lines = [`${dealer.toUpperCase()} - ON ROAD QUOTATION`, `${v.brand} ${v.model} ${v.variant}`, ""];
  for (const i of items) lines.push(`${i.label}: Rs. ${Math.abs(i.amount).toLocaleString("en-IN")}${i.amount < 0 ? " (less)" : ""}`);
  for (const f of freebies) lines.push(`FREE: ${f.item} worth Rs. ${f.value.toLocaleString("en-IN")}`);
  lines.push("", `Delivery: ${wait} weeks from booking. Valid 7 days.`);
  return lines.join("\n");
}

export function seed(conn: DatabaseSync) {
  conn.exec("BEGIN");
  const insCity = conn.prepare("INSERT INTO cities VALUES (?,?,?,?,?)");
  for (const c of CITIES) insCity.run(c.id, c.name, c.state, c.car_road_tax, c.bike_road_tax);

  const insV = conn.prepare("INSERT INTO vehicles VALUES (?,?,?,?,?,?,?,?,?,?)");
  for (const v of VEHICLES) insV.run(v.id, v.type, v.brand, v.model, v.variant, v.body, v.fuel, v.transmission, v.ex_showroom, v.tagline);

  const insD = conn.prepare("INSERT INTO dealers VALUES (?,?,?,?,?,?,?,?,?,?,?,?)");
  const dealers: { id: string; name: string; city: string; type: "car" | "bike"; brands: string[] }[] = [];
  let n = 0;
  for (const [city, list] of Object.entries(DEALERS)) {
    for (const [name, area, group, rating] of list) {
      const id = `d_${name.toLowerCase().replace(/[^a-z]+/g, "_").replace(/_$/, "")}`;
      const brands = BRAND_GROUPS[group];
      const type = group.endsWith("Car") ? "car" : "bike";
      const slug = name.toLowerCase().replace(/[^a-z]+/g, "");
      const cityName = CITIES.find((c) => c.id === city)!.name;
      // Contact details are fictional; .example is a reserved domain that can never belong to anyone.
      insD.run(id, name, city, area, type, JSON.stringify(brands), rating, 20 + ((n * 37) % 180),
        `sales@${slug}.example`, `${10 + ((n * 13) % 80)}, Main Road, ${area}, ${cityName}`, n % 3 === 0 ? "Mon-Sun, 9:30am-8pm" : "Mon-Sat, 10am-7:30pm", 1 + (n % 5));
      dealers.push({ id, name, city, type, brands });
      n++;
    }
  }

  const insP = conn.prepare("INSERT INTO pools (id, vehicle_id, city_id, target_size, min_size, status, buy_within_days, color_flexible, created_at) VALUES (?,?,?,?,?,?,?,?, datetime('now', ?))");
  const insM = conn.prepare("INSERT INTO members (id, pool_id, name, token_paid, finance_ready, intent, trade_in, joined_at) VALUES (?,?,?,?,?,?,?, datetime('now', ?))");
  const insB = conn.prepare("INSERT INTO booking_days (id, pool_id, day, dealer_id, proposed_by, created_at) VALUES (?,?, date('now', ?),?,?, datetime('now', '-5 hours'))");
  const insR = conn.prepare("INSERT INTO booking_rsvps (booking_id, member_id) VALUES (?,?)");
  const insF = conn.prepare("INSERT INTO forum_posts (id, pool_id, member_id, kind, body, created_at) VALUES (?,?,?,?,?, datetime('now', ?))");
  const insQ = conn.prepare("INSERT INTO quotes (id, pool_id, dealer_id, round, raw_text, line_items, freebies, waiting_weeks, notes, parsed_by, created_at) VALUES (?,?,?,?,?,?,?,?,?,?, datetime('now', ?))");

  const insMsg = conn.prepare("INSERT INTO messages (id, pool_id, dealer_id, member_id, sender, kind, body, meta, read_by_dealer, read_by_buyer, created_at) VALUES (?,?,?,?,?,?,?,?,?,?, datetime('now', ?))");

  POOLS.forEach(([vid, cid, target, count], pi) => {
    const pid = `p_${vid}_${cid}`;
    const min = minSizeFor(target);
    const status = count >= min ? "bidding" : "forming";
    insP.run(pid, vid, cid, target, min, status, [30, 45, 60][pi % 3], pi % 3 === 0 ? 0 : 1, `-${count + 2} days`);
    for (let m = 0; m < count; m++) {
      const name = `${FIRST[(pi * 7 + m * 3) % FIRST.length]} ${LAST[(pi * 5 + m) % LAST.length][0]}.`;
      const token = status === "bidding" || m % 3 !== 0 ? 1 : 0;
      // Roughly: a fifth are ready to book, two fifths serious, the rest exploring (forming pools skew earlier).
      const intent = status === "bidding" ? (m % 5 === 0 ? "ready" : m % 5 <= 2 ? "serious" : "exploring") : m % 3 === 0 ? "serious" : "exploring";
      insM.run(`m_${pi}_${m}`, pid, name, token, m % 2, intent, m % 4 === 1 ? 1 : 0, `-${count - m} days`);
    }
    seedForum(insF, pid, pi, VEHICLES.find((x) => x.id === vid)!, status, count, min);
    if (status !== "bidding") return;
    const v = VEHICLES.find((x) => x.id === vid)!;
    const c = CITIES.find((x) => x.id === cid)!;
    const eligible = dealers.filter((d) => d.city === cid && d.type === v.type && d.brands.includes(v.brand));
    // Smaller pools attract fewer dealers.
    const bidders = eligible.slice(0, Math.max(1, Math.round(eligible.length * groupFactor(count, target))));
    bidders.forEach((d, di) => {
      const st = styleFor(pi + di, v.type === "car");
      const items = buildQuoteItems(v, c, st, groupFactor(count, target));
      insQ.run(`q_${pi}_${di}`, pid, d.id, 1, renderQuoteText(d.name, v, items, st.freebies, st.wait), JSON.stringify(items), JSON.stringify(st.freebies), st.wait, null, "seed", `-${di + 1} hours`);
    });

    // Bigger bidding pools already have a "book together" day proposed, with the ready buyers in.
    if (count >= 12 && bidders.length) {
      const bid = `b_${pi}`;
      insB.run(bid, pid, `+${4 + (pi % 3)} days`, bidders[0].id, `m_${pi}_0`);
      for (let m = 0; m < count; m += 5) insR.run(bid, `m_${pi}_${m}`);
      insF.run(`f_${pi}_b`, pid, `m_${pi}_0`, "post", `Proposed a group booking day with ${bidders[0].name}. Ready buyers, tap "I'm in" in Book together so we can show the dealer real numbers.`, "-5 hours");
    }

    // A couple of sample buyer-dealer conversations so the inboxes aren't empty.
    if (bidders.length && pi % 2 === 0) {
      const d = bidders[0];
      const thread: [string, "buyer" | "dealer", "message" | "callback" | "test_drive", string, string | null][] = [
        [`m_${pi}_1`, "buyer", "message", `Hi, is the ${v.model} available in ${v.type === "car" ? "white" : "black"}? And can the insurance be from my own insurer?`, null],
        [`m_${pi}_1`, "dealer", "message", `Yes, both are fine. ${v.type === "car" ? "White" : "Black"} stock is arriving next week, and you can bring your own insurance; we'll adjust the quote.`, null],
        [`m_${pi}_2`, "buyer", "test_drive", "I'd like to book a test drive.", JSON.stringify({ date: "Saturday morning" })],
      ];
      thread.forEach(([mid, sender, kind, body, meta], i) =>
        insMsg.run(`msg_${pi}_${i}`, pid, d.id, mid, sender, kind, body, meta, sender === "buyer" && i === 2 ? 0 : 1, 1, `-${(3 - i) * 5} hours`),
      );
    }
  });
  // A few people sit in two pools at once (deciding between two models), as real buyers do.
  const insCross = conn.prepare("UPDATE members SET name = ?, user_key = ? WHERE id = ?");
  CROSS_POOL.forEach(([name, ids], i) => ids.forEach((mid) => insCross.run(name, `u_seed_${i}`, mid)));
  conn.exec("COMMIT");
}

// [name, member ids in different pools]. Pool indexes follow POOLS: 0 creta, 10 xuv3xo (both Mumbai), 1 classic, 15 cb350 (Mumbai), 3 himalayan, 6 duke (Bengaluru).
const CROSS_POOL: [string, string[]][] = [
  ["Aditya K.", ["m_0_1", "m_10_1"]],
  ["Meera S.", ["m_1_2", "m_15_2"]],
  ["Rohan D.", ["m_3_1", "m_6_1"]],
];

function seedForum(ins: { run: (...a: (string | null)[]) => unknown }, pid: string, pi: number, v: { model: string; type: string }, status: string, count: number, min: number) {
  const thing = v.type === "car" ? "car" : "bike";
  const posts: [string | null, string][] =
    status === "bidding"
      ? [
          [null, `Pool reached ${min} buyers. Dealers are now invited to quote.`],
          [`m_${pi}_1`, `Has anyone test-driven the ${v.model}? I'm also looking at another pool, so I'd like to hear from people who've driven it.`],
          [`m_${pi}_2`, `Did a test ride last weekend. Really liked it. The waiting period is the only issue, so pooling makes sense.`],
          [`m_${pi}_0`, `I'm ready to book once round-2 prices come in. If 5-6 of us book in the same week, we can ask the best dealer for something extra on top.`],
          [`m_${pi}_3`, `Leaning towards this one, but I'll wait for round-2 prices before committing.`],
          [`m_${pi}_4`, `Still exploring. Will watch the offers for a week before deciding.`],
        ]
      : [
          [`m_${pi}_0`, `Started this pool! We need ${min} buyers before dealers quote. Share it with anyone looking for a ${v.model}.`],
          ...(count > 1 ? [[`m_${pi}_1`, `Joined. I'm comparing this with another ${thing} too, so I'll decide after test rides.`] as [string, string]] : []),
        ];
  posts.forEach(([mid, body], i) => {
    if (mid && Number(mid.split("_")[2]) >= count) return;
    ins.run(`f_${pi}_${i}`, pid, mid, mid ? "post" : "system", body, `-${(posts.length - i) * 7} hours`);
  });
}
