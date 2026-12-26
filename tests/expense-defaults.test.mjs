import test from "node:test";
import assert from "node:assert/strict";
import { ExpenseEditor } from "../app/expense.mjs";
import { balances } from "../app/engine.mjs";
globalThis.localStorage = {
  getItem: () => null,
  setItem() {},
  removeItem() {},
};
const group = () => ({
  id: "five",
  name: "Five",
  kind: "trip",
  currency: "INR",
  members: ["You", "jayesh", "rahul", "pavin", "kishore"].map((name) => ({
    name,
    active: true,
  })),
  expenses: [],
  payments: [],
});
test("New expense defaults equal, amount-only is ready, payer gets 480 and others owe 120", () => {
  const g = group(),
    editor = new ExpenseEditor(
      g,
      null,
      () => {},
      () => {},
    );
  assert.equal(editor.state.mode, "Equally");
  editor.state.text = "600";
  editor.state.manual.payer = "jayesh";
  const c = editor.compute();
  assert.equal(c.valid, true);
  assert.equal(c.people.length, 5);
  assert.deepEqual(
    Object.values(c.shares),
    [12000, 12000, 12000, 12000, 12000],
  );
  g.expenses.push({
    id: "one",
    settled: c.settled,
    payers: c.payers,
    shares: c.settlementShares,
  });
  assert.deepEqual(balances(g).net, {
    You: -12000,
    jayesh: 48000,
    rahul: -12000,
    pavin: -12000,
    kishore: -12000,
  });
});
test("All split modes preserve their input and exact validation; Shares starts at one", () => {
  const editor = new ExpenseEditor(
    group(),
    null,
    () => {},
    () => {},
  );
  editor.state.text = "600 food";
  editor.switchMode("Amounts");
  assert.equal(editor.compute().valid, true);
  editor.state.values.You = "100";
  editor.state.edited.You = true;
  assert.equal(editor.compute().valid, false);
  editor.switchMode("Percent");
  assert.equal(editor.compute().valid, true);
  editor.switchMode("Shares");
  assert.deepEqual(Object.values(editor.state.values), [
    "1",
    "1",
    "1",
    "1",
    "1",
  ]);
  assert.equal(editor.compute().valid, true);
  editor.switchMode("Amounts");
  assert.equal(editor.state.values.You, "100");
  assert.equal(editor.state.edited.You, true);
  assert.equal(editor.compute().valid, false);
});
