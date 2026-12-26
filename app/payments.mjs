import { decimal, integer } from "./money.mjs";
export function createUpiLink(payee, amount, currency, note) {
  integer(amount);
  if (amount <= 0) throw Error("Enter a positive payment amount");
  if (currency !== "INR") throw Error("UPI supports INR payments.");
  if (!/^[\w.\-]{2,}@[\w.\-]{2,}$/.test(payee.upi || ""))
    throw Error("Ask this person for their UPI ID.");
  return (
    "upi://pay?" +
    new URLSearchParams({
      pa: payee.upi,
      pn: payee.name,
      am: decimal(amount, "INR"),
      cu: "INR",
      tn: note,
    })
  );
}
