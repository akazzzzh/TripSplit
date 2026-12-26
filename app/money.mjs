export const currencies = {
  INR: { symbol: "₹", decimals: 2, indian: true },
  THB: { symbol: "฿", decimals: 2 },
  USD: { symbol: "$", decimals: 2 },
  EUR: { symbol: "€", decimals: 2 },
  GBP: { symbol: "£", decimals: 2 },
  JPY: { symbol: "¥", decimals: 0 },
  KWD: { symbol: "KD ", decimals: 3 },
  BHD: { symbol: "BD ", decimals: 3 },
  SGD: { symbol: "S$", decimals: 2 },
  MYR: { symbol: "RM ", decimals: 2 },
};
export function integer(n) {
  if (!Number.isSafeInteger(n))
    throw Error("Amount is outside the supported range");
  return n;
}
export function parseUnits(value, currency = "INR") {
  const d = currencies[currency]?.decimals;
  if (d === undefined) throw Error("Unknown currency");
  const s = String(value).replace(/,/g, "").trim();
  if (!/^\d+(\.\d*)?$/.test(s)) throw Error("Enter a positive amount");
  const [a, b = ""] = s.split(".");
  if (b.length > d) throw Error(`${currency} allows ${d} decimal places`);
  return integer(
    Number(BigInt(a) * 10n ** BigInt(d) + BigInt(b.padEnd(d, "0") || "0")),
  );
}
export function decimal(amount, currency = "INR") {
  integer(amount);
  const d = currencies[currency].decimals,
    s = String(Math.abs(amount)).padStart(d + 1, "0");
  return (amount < 0 ? "-" : "") + (d ? s.slice(0, -d) + "." + s.slice(-d) : s);
}
export function format(amount, currency = "INR", signed = false) {
  integer(amount);
  const c = currencies[currency];
  let [a, b] = decimal(Math.abs(amount), currency).split(".");
  a =
    c.indian && a.length > 3
      ? a.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ",") + "," + a.slice(-3)
      : a.replace(/\B(?=(\d{3})+$)/g, ",");
  return (
    (amount < 0 ? "−" : signed && amount > 0 ? "+" : "") +
    c.symbol +
    a +
    (b && /[1-9]/.test(b) ? "." + b : "")
  );
}
export function ratio(text) {
  const s = String(text).trim();
  if (!/^\d+(\.\d{1,9})?$/.test(s)) throw Error("Enter a valid exchange rate");
  const [a, b = ""] = s.split(".");
  const n = BigInt(a + b),
    d = 10n ** BigInt(b.length);
  if (!n) throw Error("Rate must be above zero");
  return { n: n.toString(), d: d.toString() };
}
export function convert(amount, from, to, rate) {
  integer(amount);
  if (
    !currencies[from] ||
    !currencies[to] ||
    !rate ||
    !/^\d{1,20}$/.test(String(rate.n)) ||
    !/^\d{1,20}$/.test(String(rate.d)) ||
    BigInt(rate.n) <= 0n ||
    BigInt(rate.d) <= 0n
  )
    throw Error("Enter a positive exchange rate");
  const n =
      BigInt(amount) * BigInt(rate.n) * 10n ** BigInt(currencies[to].decimals),
    d = BigInt(rate.d) * 10n ** BigInt(currencies[from].decimals);
  return integer(Number((n + d / 2n) / d));
}
export function allocate(total, weights) {
  integer(total);
  if (total < 0) throw Error("Amount must be positive");
  const entries = Object.entries(weights);
  if (!entries.length) throw Error("Pick at least one person");
  for (const [, v] of entries)
    if (!Number.isSafeInteger(v) || v < 0) throw Error("Invalid split");
  const sum = entries.reduce((a, [, v]) => a + BigInt(v), 0n);
  if (!sum) throw Error("Pick at least one share");
  const out = {};
  let remainder = total;
  for (const [k, v] of entries) {
    out[k] = Number((BigInt(total) * BigInt(v)) / sum);
    remainder -= out[k];
  }
  for (const [k, v] of entries) {
    if (!remainder) break;
    if (v > 0) {
      out[k]++;
      remainder--;
    }
  }
  return out;
}
export function split(total, mode, values) {
  integer(total);
  for (const v of Object.values(values)) {
    integer(v);
    if (v < 0) throw Error("Invalid split");
  }
  if (mode === "Amounts") {
    if (Object.values(values).reduce((a, b) => a + b, 0) !== total)
      throw Error("Amounts must add up to the total");
    return { ...values };
  }
  if (
    mode === "Percent" &&
    Object.values(values).reduce((a, b) => a + b, 0) !== 10000
  )
    throw Error("Percent must add up to 100");
  return allocate(total, values);
}
