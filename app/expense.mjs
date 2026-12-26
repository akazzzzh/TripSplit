import { esc, avatar, button, icon, toast, today } from "./ui.mjs";
import { parseExpense } from "./parser.mjs";
import {
  currencies,
  format,
  parseUnits,
  decimal,
  ratio,
  convert,
  allocate,
  split,
} from "./money.mjs";
export class ExpenseEditor {
  constructor(group, expense, onSave, onClose) {
    this.group = group;
    this.expense = expense;
    this.onSave = onSave;
    this.onClose = onClose;
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem("draft:" + group.id));
    } catch {}
    this.state = expense
      ? {
          text: expense.title + " " + decimal(expense.amount, expense.currency),
          mode: expense.mode || "Equally",
          manual: {
            currency: expense.currency,
            category: expense.category,
            payer: Object.keys(expense.payers)[0],
            off: Object.fromEntries(
              group.members.map((m) => [m.name, !(m.name in expense.shares)]),
            ),
          },
          values:
            expense.mode === "Amounts"
              ? Object.fromEntries(
                  Object.entries(allocate(expense.amount, expense.shares)).map(
                    ([k, v]) => [k, decimal(v, expense.currency)],
                  ),
                )
              : expense.mode === "Percent"
                ? Object.fromEntries(
                    Object.entries(allocate(10000, expense.shares)).map(
                      ([k, v]) => [k, decimal(v, "INR")],
                    ),
                  )
                : expense.weights || {},
          rateText: decimalRate(expense.rate),
          date: expense.date,
          note: expense.note || "",
          repeats: !!expense.repeats,
          multi: Object.keys(expense.payers).length > 1,
          payValues: Object.fromEntries(
            Object.entries(allocate(expense.amount, expense.payers)).map(
              ([k, v]) => [k, decimal(v, expense.currency)],
            ),
          ),
        }
      : saved || {
          text: "",
          mode: "Equally",
          manual: {},
          values: {},
          date: today(),
          note: "",
          repeats: false,
          multi: false,
          payValues: {},
        };
    if (!expense && this.state.splitRevision !== 2) {
      this.state.mode = "Equally";
      this.state.manual.off = {};
    }
    this.state.splitRevision = 2;
    this.state.modeValues ||= {};
    this.state.modeEdited ||= {};
    this.state.edited ||= {};
  }
  switchMode(mode) {
    const c = this.compute();
    this.state.modeValues[this.state.mode] = { ...this.state.values };
    this.state.modeEdited[this.state.mode] = { ...this.state.edited };
    this.state.mode = mode;
    this.state.edited = { ...(this.state.modeEdited[mode] || {}) };
    const included = c.people,
      base = c.valid
        ? c.shares
        : c.p.amount && included.length
          ? allocate(
              c.p.amount,
              Object.fromEntries(included.map((n) => [n, 1])),
            )
          : {};
    this.state.values = this.state.modeValues[mode]
      ? { ...this.state.modeValues[mode] }
      : mode === "Amounts"
        ? Object.fromEntries(
            included.map((n) => [n, decimal(base[n] || 0, c.p.currency)]),
          )
        : mode === "Percent" && included.length
          ? Object.fromEntries(
              Object.entries(
                allocate(
                  10000,
                  Object.fromEntries(included.map((n) => [n, 1])),
                ),
              ).map(([n, v]) => [n, decimal(v, "INR")]),
            )
          : mode === "Shares"
            ? Object.fromEntries(included.map((n) => [n, "1"]))
            : {};
  }
  mobileEntry() {
    return globalThis.matchMedia?.("(max-width: 768px)").matches || false;
  }
  prepareMobileEntry() {
    if (!this.mobileEntry() || this.state.entryName !== undefined) return;
    const parsed = parseExpense(this.state.text, { ...this.group, lastCurrency: this.state.manual.currency || this.group.lastCurrency });
    this.state.entryName = this.expense?.title || parsed.title || "";
    this.state.entryAmount = this.expense ? decimal(this.expense.amount, this.expense.currency) : parsed.amount ? decimal(parsed.amount, this.state.manual.currency || parsed.currency) : "";
    this.state.manual.currency ||= this.expense?.currency || parsed.currency;
    this.state.manual.payer ||= parsed.payer;
    this.state.manual.category ||= this.expense?.category || parsed.category;
    this.state.manual.off ||= {};
    for (const name of parsed.excluded) this.state.manual.off[name] ??= true;
  }
  compute() {
    this.prepareMobileEntry();
    const s = this.state,
      structured = this.mobileEntry() || s.entryName !== undefined && s.text === `${s.entryName} ${s.entryAmount}`,
      p = structured ? {
        title: s.entryName.trim(), amount: 0,
        currency: s.manual.currency || this.group.lastCurrency || this.group.currency,
        payer: s.manual.payer || this.group.lastPayer || this.group.myName || "You",
        category: s.manual.category || this.expense?.category || "Other", excluded: [], error: "",
      } : parseExpense(s.text, this.group);
    Object.assign(
      p,
      Object.fromEntries(Object.entries(s.manual).filter(([k]) => k !== "off")),
    );
    if (s.manual.payer && p.error.startsWith("Which ")) p.error = "";
    if (structured) {
      try { p.amount = s.entryAmount.trim() ? parseUnits(s.entryAmount, p.currency) : 0; }
      catch (error) { p.error = error.message; }
      if (!p.title) p.error = "Add an expense name.";
    } else if (s.manual.currency) {
      try {
        const n = s.text.replace(/,(?=\d)/g, "").match(/\d+(?:\.\d+)?/);
        p.amount = n ? parseUnits(n[0], p.currency) : 0;
        p.error = "";
      } catch (e) {
        p.error = e.message;
      }
    }
    const people = this.group.members
      .filter((m) =>
        s.manual.off?.[m.name] !== undefined
          ? !s.manual.off[m.name]
          : !p.excluded.includes(m.name) && m.active !== false,
      )
      .map((m) => m.name);
    let shares = {},
      payers = {},
      settled = 0,
      settlementShares = {},
      valid = false,
      error = p.error,
      rate;
    try {
      if (error) throw Error(error);
      if (!p.amount) throw Error("Add an amount to split it.");

      if (!people.length) throw Error("Pick at least one person.");
      const weights = {};
      for (const name of people) {
        weights[name] =
          s.mode === "Equally"
            ? 1
            : s.mode === "Amounts"
              ? parseUnits(s.values[name] || "0", p.currency)
              : s.mode === "Percent"
                ? parseUnits(s.values[name] || "0", "INR")
                : parseUnits(s.values[name] || "1", "JPY");
      }
      shares = split(p.amount, s.mode, weights);
      if (s.multi) {
        const payWeights = Object.fromEntries(
          this.group.members
            .map((m) => [
              m.name,
              parseUnits(s.payValues[m.name] || "0", p.currency),
            ])
            .filter(([, v]) => v),
        );
        if (Object.values(payWeights).reduce((a, b) => a + b, 0) !== p.amount)
          throw Error("Payer amounts must add up to the total");
        payers = payWeights;
      } else payers = { [p.payer]: p.amount };
      rate =
        p.currency === this.group.currency
          ? { n: "1", d: "1" }
          : ratio(
              s.rateText ||
                this.group.rates?.[p.currency] ||
                (p.currency === "THB" && this.group.currency === "INR"
                  ? "2.70"
                  : "0"),
            );
      settled = convert(p.amount, p.currency, this.group.currency, rate);
      if (!settled) throw Error("Converted amount must be above zero");
      settlementShares =
        s.mode === "Amounts"
          ? allocate(settled, shares)
          : split(settled, s.mode, weights);
      valid = true;
    } catch (e) {
      error = e.message;
      if (
        p.amount &&
        people.length &&
        ["Amounts", "Percent"].includes(s.mode)
      ) {
        try {
          const expected = s.mode === "Percent" ? 10000 : p.amount,
            sum = people.reduce(
              (a, n) =>
                a +
                parseUnits(
                  s.values[n] || "0",
                  s.mode === "Percent" ? "INR" : p.currency,
                ),
              0,
            ),
            left = expected - sum;
          if (left)
            error =
              (left > 0 ? "Still to split: " : "Over by: ") +
              (s.mode === "Percent"
                ? decimal(Math.abs(left), "INR") + "%"
                : format(Math.abs(left), p.currency));
        } catch {}
      }
      try {
        const w = Object.fromEntries(people.map((n) => [n, 1]));
        if (p.amount && people.length && s.mode !== "Amounts")
          shares = allocate(p.amount, w);
      } catch {}
    }
    let effect = 0;
    if (valid) {
      const ps = allocate(settled, payers),
        ss = settlementShares;
      effect =
        (ps[this.group.myName || "You"] || 0) -
        (ss[this.group.myName || "You"] || 0);
    }
    return {
      p,
      people,
      shares,
      payers,
      settled,
      settlementShares,
      rate,
      effect,
      valid,
      error,
    };
  }
  mount(host) {
    this.host = host;
    this.render();
    host.addEventListener("input", (e) => {
      const t = e.target,
        key = t.dataset.field;
      if (key) {
        if (key === "entryName" || key === "entryAmount") {
          this.state[key] = t.value;
          this.state.text = `${this.state.entryName} ${this.state.entryAmount}`;
        } else if (key === "text") {
          delete this.state.entryName;
          delete this.state.entryAmount;
          this.state.text = t.value;
          if (!t.value) {
            this.state.manual = {};
            this.state.values = {};
            this.state.modeValues = {};
            this.state.modeEdited = {};
            this.state.edited = {};
          }
        } else if (key === "rateText" || key === "note" || key === "date")
          this.state[key] = t.value;
        else if (key === "value") {
          this.state.values[t.dataset.name] = t.value;
          if (t.value.trim()) this.state.edited[t.dataset.name] = true;
          else delete this.state.edited[t.dataset.name];
        } else if (key === "payValue")
          this.state.payValues[t.dataset.name] = t.value;
        else if (key === "repeats") this.state.repeats = t.checked;
        else if (key === "multi") this.state.multi = t.checked;
        this.update();
      }
    });
    host.addEventListener("change", (e) => {
      const t = e.target;
      if (t.dataset.manual) {
        this.state.manual[t.dataset.manual] = t.value;
        this.update();
      }
      if (t.dataset.field === "multi") {
        this.state.multi = t.checked;
        this.update();
      }
    });
    host.addEventListener("click", (e) => {
      const t = e.target.closest("[data-editor]");
      if (!t) return;
      const a = t.dataset.editor;
      if (a === "close") this.onClose();
      if (a === "mode") {
        this.switchMode(t.dataset.mode);
        this.update();
      }
      if (a === "toggle") {
        const c = this.compute(),
          name = t.dataset.name;
        this.state.manual.off ||= {};
        this.state.manual.off[name] = c.people.includes(name);
        this.update();
      }
      if (a === "rest") {
        const c = this.compute(),
          name = t.dataset.name;
        if (this.state.edited[name]) return;
        if (this.state.mode === "Amounts") {
          const sum = Object.entries(this.state.values)
            .filter(([k]) => k !== name && c.people.includes(k))
            .reduce((a, [, v]) => a + parseUnits(v || "0", c.p.currency), 0);
          this.state.values[name] = decimal(
            Math.max(0, c.p.amount - sum),
            c.p.currency,
          );
        }
        if (this.state.mode === "Percent") {
          const sum = Object.entries(this.state.values)
            .filter(([k]) => k !== name && c.people.includes(k))
            .reduce((a, [, v]) => a + parseUnits(v || "0", "INR"), 0);
          this.state.values[name] = decimal(Math.max(0, 10000 - sum), "INR");
        }
        this.update();
      }
      if (a === "save") {
        try {
          this.save();
        } catch (error) {
          toast(error.message);
        }
      }
    });
    host.addEventListener("keydown", (e) => {
      if (this.mobileEntry() && e.key === "Enter" && e.target.matches("[data-field=entryName]")) {
        e.preventDefault();
        host.querySelector("[data-field=entryAmount]")?.focus();
        return;
      }
      if (e.key === "Enter" && e.target.matches("[data-field=text],[data-field=entryAmount]")) {
        e.preventDefault();
        try {
          this.save();
        } catch (error) {
          toast(error.message);
        }
      }
    });
    setTimeout(() => host.querySelector(this.mobileEntry() ? "[data-field=entryName]" : "[data-field=text]")?.focus(), 80);
  }
  update() {
    const scrollTop = this.host.querySelector(".panel-body")?.scrollTop || 0;
    const t = document.activeElement,
      field = t?.dataset.field,
      name = t?.dataset.name,
      selection = t?.selectionStart;
    try {
      localStorage.setItem(
        "draft:" + this.group.id,
        JSON.stringify(this.state),
      );
    } catch {}
    this.render();
    this.host.querySelector(".panel-body").scrollTop = scrollTop;
    if (field) {
      const next = [...this.host.querySelectorAll("[data-field]")].find(
        (x) => x.dataset.field === field && x.dataset.name === name,
      );
      next?.focus({ preventScroll: true });
      if (next?.setSelectionRange && selection !== null)
        try {
          next.setSelectionRange(selection, selection);
        } catch {}
    }
  }
  render() {
    const s = this.state,
      c = this.compute(),
      { p } = c;
    const restPerson = c.people.filter((n) => !s.edited[n]).at(-1);
    const title = p.title
      ? p.title.replace(/\b\p{L}/gu, (char) => char.toLocaleUpperCase())
      : "Add expense";
    const amounts = Object.values(c.shares),
      minimum = Math.min(...amounts),
      maximum = Math.max(...amounts);
    const summary =
      c.valid && s.mode === "Equally"
        ? "Split equally - " +
          format(minimum, p.currency) +
          (minimum !== maximum ? " to " + format(maximum, p.currency) : "") +
          " / person"
        : c.valid
          ? (c.effect < 0 ? "You owe " : "You lend ") +
            format(Math.abs(c.effect), this.group.currency)
          : c.error;
    this.host.innerHTML = `<section class="panel expense-panel" role="dialog" aria-modal="true" aria-labelledby="expense-heading"><header class="panel-head"><h2 id="expense-heading">${esc(title)}</h2><button class="icon-btn" data-editor="close" aria-label="Close">${icon("close")}</button></header><div class="panel-body stack">${this.mobileEntry() ? `<div class="mobile-expense-fields"><label class="field" for="expense-name">Expense name<input id="expense-name" data-field="entryName" autocomplete="off" enterkeyhint="next" value="${esc(s.entryName || "")}"></label><label class="field" for="expense-amount">Amount<input id="expense-amount" data-field="entryAmount" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="${esc(s.entryAmount || "")}"></label></div>` : `<label><span class="muted" style="position:absolute;clip-path:inset(50%)">Describe the expense</span><input class="expense-line" data-field="text" autocomplete="off" placeholder="" value="${esc(s.text)}"></label><div class="row between"><div class="expense-big"><span class="symbol">${esc(currencies[p.currency].symbol)}</span>${esc(format(p.amount, p.currency).replace(currencies[p.currency].symbol, ""))}</div><div class="muted" style="text-align:right">${p.currency === this.group.currency ? "In " + p.currency : c.valid ? format(c.settled, this.group.currency) : "Enter a rate"}<br>${esc(p.category)}</div></div>`}<div class="expense-meta"><div><label for="payer">Paid by</label><select id="payer" data-manual="payer">${this.group.members.map((m) => `<option ${m.name === p.payer ? "selected" : ""}>${esc(m.name)}</option>`).join("")}</select></div><div><label for="expense-date">Date</label><input id="expense-date" type="date" data-field="date" value="${esc(s.date)}"></div><div><label for="currency">Currency</label><select id="currency" data-manual="currency">${Object.keys(
      currencies,
    )
      .map(
        (cur) =>
          `<option ${cur === p.currency ? "selected" : ""}>${cur}</option>`,
      )
      .join(
        "",
      )}</select></div></div>${p.currency !== this.group.currency ? `<label class="row"><span class="grow muted">1 ${p.currency} in ${this.group.currency}${!navigator.onLine ? " · About" : ""}</span><input aria-label="Exchange rate" data-field="rateText" inputmode="decimal" style="width:110px" placeholder="Rate" value="${esc(s.rateText || this.group.rates?.[p.currency] || (p.currency === "THB" ? "2.70" : ""))}"></label>` : ""}<div><div class="split-tabs" role="group" aria-label="How to split">${["Equally", "Amounts", "Percent", "Shares"].map((m) => `<button data-editor="mode" data-mode="${m}" aria-pressed="${m === s.mode}" class="${m === s.mode ? "active" : ""}">${m}</button>`).join("")}</div>${this.group.members
      .map((m, i) => {
        const included = c.people.includes(m.name);
        return `<div class="split-row ${included ? "" : "excluded"}"><button class="split-person" data-editor="toggle" data-name="${esc(m.name)}" role="checkbox" aria-checked="${included}" aria-label="${included ? "Exclude" : "Include"} ${esc(m.name)}"><span class="inclusion-check" aria-hidden="true">${included ? icon("check") : ""}</span>${avatar(m.name, i)}${esc(m.name)}</button>${s.mode !== "Equally" && included ? `<input aria-label="${esc(m.name)} ${s.mode}" data-field="value" data-name="${esc(m.name)}" inputmode="decimal" value="${esc(s.values[m.name] ?? (s.mode === "Shares" ? "1" : "0"))}" placeholder="${s.mode === "Percent" ? "%" : "0"}">` : ""}${s.mode === "Amounts" ? (!included ? '<span class="split-result">Excluded</span>' : s.edited[m.name] ? '<small class="amount-edited">Edited</small>' : "") : `<span class="split-result">${included ? format(c.shares[m.name] || 0, p.currency) : "Not included"}</span>`}</div>`;
      })
      .join(
        "",
      )}</div>${!c.valid && ["Amounts", "Percent"].includes(s.mode) && restPerson ? `<button class="link" data-editor="rest" data-name="${esc(restPerson)}">Give the rest to ${esc(restPerson)}</button>` : ""}<details class="details" ${s.details ? "open" : ""}><summary>${this.mobileEntry() ? "Details · note, several payers" : "Details · note, category, several payers"}</summary><div class="stack">${this.mobileEntry() ? "" : `<label class="row"><span class="grow">Category</span><select data-manual="category">${["Food", "Transport", "Travel", "Stay", "Groceries", "Activities", "Other"].map((k) => `<option ${k === p.category ? "selected" : ""}>${k}</option>`).join("")}</select></label>`}<textarea data-field="note" aria-label="Note" placeholder="Note">${esc(s.note)}</textarea><label class="row"><input type="checkbox" data-field="repeats" ${s.repeats ? "checked" : ""}>Repeat every month</label><label class="row"><input type="checkbox" data-field="multi" ${s.multi ? "checked" : ""}>Several people paid</label>${s.multi ? this.group.members.map((m) => `<label class="row"><span class="grow">${esc(m.name)}</span><input style="width:130px" aria-label="${esc(m.name)} paid" data-field="payValue" data-name="${esc(m.name)}" inputmode="decimal" value="${esc(s.payValues[m.name] || "")}" placeholder="0"></label>`).join("") : ""}</div></details></div><footer class="panel-foot"><span class="status ${c.valid ? (c.effect < 0 ? "negative" : "positive") : "negative"}" aria-live="polite">${esc(summary)}</span><button class="btn primary" data-editor="save" ${c.valid ? "" : "disabled"}>${this.expense ? "Save changes" : "Add expense"}</button></footer></section>`;
    const details = this.host.querySelector("details");
    details.addEventListener(
      "toggle",
      () => (this.state.details = details.open),
    );
  }
  save() {
    const c = this.compute();
    if (!c.valid) {
      toast(c.error);
      return;
    }
    const s = this.state;
    const e = {
      id: this.expense?.id || crypto.randomUUID(),
      title: c.p.title || "Expense",
      amount: c.p.amount,
      settled: c.settled,
      currency: c.p.currency,
      category: c.p.category,
      payers: allocate(c.settled, c.payers),
      shares: c.settlementShares,
      mode: s.mode,
      sourceShares: c.shares,
      sourcePayers: c.payers,
      weights:
        s.mode === "Shares"
          ? Object.fromEntries(
              c.people.map((n) => [n, Number(s.values[n] || 1)]),
            )
          : s.mode === "Percent"
            ? Object.fromEntries(
                c.people.map((n) => [n, parseUnits(s.values[n] || "0", "INR")]),
              )
            : undefined,
      rate: c.rate,
      rateEstimate: !navigator.onLine && c.p.currency !== this.group.currency,
      date: s.date,
      note: s.note,
      repeats: s.repeats,
      version: (this.expense?.version || 0) + 1,
    };
    this.onSave(e);
    localStorage.removeItem("draft:" + this.group.id);
  }
}
function decimalRate(r) {
  if (!r) return "";
  const n = (BigInt(r.n) * 1000000n) / BigInt(r.d);
  const s = n.toString().padStart(7, "0");
  return (s.slice(0, -6) + "." + s.slice(-6))
    .replace(/0+$/, "")
    .replace(/\.$/, "");
}
