import { parseUnits } from "./money.mjs";
export function parseExpense(text, group) {
  const names = group.members.map((m) => m.name),
    low = text.toLowerCase();
  let currency = group.lastCurrency || group.currency;
  const hints = {
    INR: /₹|\binr\b|\brs\.?\b|rupee/i,
    THB: /฿|\bthb\b|baht/i,
    USD: /\$|\busd\b/i,
    EUR: /€|\beur\b/i,
    GBP: /£|\bgbp\b/i,
    JPY: /¥|\bjpy\b/i,
    KWD: /\bkwd\b|dinar/i,
    BHD: /\bbhd\b/i,
    SGD: /\bsgd\b/i,
    MYR: /\bmyr\b/i,
  };
  for (const [c, re] of Object.entries(hints)) if (re.test(text)) currency = c;
  const number = text.replace(/,(?=\d)/g, "").match(/\d+(?:\.\d+)?/);
  let amount = 0,
    error = "";
  try {
    if (number) amount = parseUnits(number[0], currency);
  } catch (e) {
    error = e.message;
  }
  const escape = (n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const aliases = [...new Set(names.flatMap((n) => [n, n.split(" ")[0]]))]
    .sort((a, b) => b.length - a.length)
    .map(escape)
    .join("|");
  const payerMatch =
    aliases &&
    text.match(
      new RegExp(
        `(?:(${aliases})\\s+paid\\b|(?:paid\\s+by|\\bby)\\s+(${aliases})(?=\\s|,|$))`,
        "i",
      ),
    );
  let payer = group.lastPayer || group.myName || "You";
  if (payerMatch) {
    const who = (payerMatch[1] || payerMatch[2]).toLowerCase(),
      exact = names.filter((n) => n.toLowerCase() === who),
      matches = exact.length
        ? exact
        : names.filter((n) => n.split(" ")[0].toLowerCase() === who);
    if (matches.length === 1) payer = matches[0];
    else if (matches.length > 1)
      error = `Which ${payerMatch[1] || payerMatch[2]} paid? Choose a payer.`;
  }
  const without = low.split(/\bwithout\b|\bexcept\b|\bnot\b/)[1] || "";
  const excluded = names.filter((n) =>
    new RegExp(`\\b${escape(n.toLowerCase())}\\b`, "i").test(without),
  );
  let title = text.replace(/\b(without|except|not)\b.*$/i, "");
  if (payerMatch) title = title.replace(payerMatch[0], "");
  title = title
    .replace(/[₹฿$€£¥]/g, "")
    .replace(/\d[\d,.]*/g, "")
    .replace(
      /\b(inr|thb|usd|eur|gbp|jpy|kwd|bhd|sgd|myr|rs|baht|rupees?)\b/gi,
      "",
    )
    .replace(/[,\s]+$/, "")
    .trim();
  const category =
    [
      ["Food", /dinner|lunch|coffee|breakfast|drinks|chai/i],
      ["Travel", /flight|plane/i],
      ["Transport", /taxi|cab|van|bus|train|fuel|scooter/i],
      ["Stay", /hotel|villa|room|rent/i],
      ["Groceries", /grocer|market|water/i],
      ["Activities", /boat|ticket|kayak|climb|tour|massage/i],
    ].find(([, re]) => re.test(title))?.[0] || "Other";
  return { title, amount, currency, payer, excluded, category, error };
}
