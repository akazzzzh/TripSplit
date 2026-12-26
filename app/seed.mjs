import { allocate } from "./money.mjs";
export function seedGroups(krabi) {
  const flat = {
    ...structuredClone(krabi),
    id: "flat-402",
    name: "Flat 402",
    kind: "home",
    picture: "home",
    dates: "Every month",
    lastCurrency: "INR",
    members: ["You", "Nikhil", "Sana"].map((name, i) => ({
      name,
      role: i ? "member" : "owner",
      active: true,
      upi: "",
    })),
    expenses: [],
    payments: [
      {
        id: "flat-payment",
        from: "Nikhil",
        to: "You",
        amount: 1209400,
        date: "2026-12-23",
        method: "UPI",
        recordedBy: "You",
      },
    ],
  };
  for (const [id, title, amount, payer, day, repeat] of [
    ["rent", "Rent", 4800000, "You", 1, true],
    ["cook", "Cook", 600000, "Nikhil", 5, true],
    ["wifi", "Wi-Fi", 117900, "Nikhil", 8, true],
    ["electric", "Electricity", 264000, "Sana", 23, false],
  ])
    flat.expenses.push({
      id,
      title,
      amount,
      settled: amount,
      currency: "INR",
      rate: { n: "1", d: "1" },
      date: "2026-12-" + String(day).padStart(2, "0"),
      category: "Other",
      payers: { [payer]: amount },
      shares: allocate(amount, { You: 1, Nikhil: 1, Sana: 1 }),
      mode: "Equally",
      repeats: repeat,
      version: 1,
    });
  const football = {
    ...structuredClone(flat),
    id: "football",
    name: "Football",
    kind: "evening",
    picture: "football",
    dates: "Thursdays",
    members: ["You", "Arjun"].map((name, i) => ({
      name,
      role: i ? "member" : "owner",
      active: true,
      upi: "",
    })),
    expenses: [
      {
        id: "pitch",
        title: "Thursday pitch",
        amount: 60000,
        settled: 60000,
        currency: "INR",
        rate: { n: "1", d: "1" },
        date: "2026-12-24",
        category: "Activities",
        payers: { Arjun: 60000 },
        shares: { You: 30000, Arjun: 30000 },
        mode: "Equally",
        version: 1,
      },
    ],
    payments: [],
  };
  const ladakh = {
    ...structuredClone(football),
    id: "ladakh",
    name: "Ladakh",
    kind: "trip",
    picture: "ladakh",
    dates: "June 2027",
    expenses: [],
    payments: [],
  };
  return [krabi, flat, football, ladakh];
}
