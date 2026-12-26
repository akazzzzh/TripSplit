import test from 'node:test';
import assert from 'node:assert/strict';
import { ExpenseEditor } from '../app/expense.mjs';

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });
globalThis.matchMedia = () => ({ matches: true });
const group = (currency = 'INR') => ({ id: 'independent', currency, name: 'Test', expenses: [], payments: [], members: ['You','Asha','Tara'].map(name => ({ name, active: true })) });

test('mobile names retain numbers and payer-like text without changing the amount or payer', () => {
  let saved;
  const editor = new ExpenseEditor(group(), null, value => { saved = value; }, () => {});
  editor.compute();
  editor.state.entryName = 'Room 101, Asha paid';
  editor.state.entryAmount = '1,500.50';
  const result = editor.compute();
  assert.equal(result.p.title, 'Room 101, Asha paid');
  assert.equal(result.p.amount, 150050);
  assert.equal(result.p.payer, 'You');
  assert.equal(result.valid, true);
  editor.save();
  assert.equal(saved.title, 'Room 101, Asha paid');
  assert.equal(Object.values(saved.shares).reduce((a,b) => a+b), 150050);
});
test('mobile entry rejects empty names, zero, negative and malformed amounts', () => {
  const editor = new ExpenseEditor(group(), null, () => {}, () => {});
  editor.compute();
  editor.state.entryName = 'Dinner';
  for (const amount of ['', '0', '-1', 'abc', '1.234']) {
    editor.state.entryAmount = amount;
    assert.equal(editor.compute().valid, false, amount);
  }
  editor.state.entryAmount = '100';
  editor.state.entryName = '  ';
  assert.equal(editor.compute().valid, false);
});
test('explicit amount respects currencies with zero and three decimal places', () => {
  for (const [currency, amount, units] of [['JPY','1500',1500], ['KWD','1.234',1234]]) {
    const editor = new ExpenseEditor(group(currency), null, () => {}, () => {});
    editor.compute(); editor.state.entryName = 'Trip 2026'; editor.state.entryAmount = amount;
    assert.equal(editor.compute().p.amount, units);
    assert.equal(editor.compute().valid, true);
  }
});
test('editing keeps numeric names, original category and exact currency amount', () => {
  const expense = { id: 'old', title: 'Flight 2026', amount: 1234, currency: 'KWD', category: 'Travel', payers: { You: 1234 }, shares: { You: 412, Asha: 411, Tara: 411 }, rate: { n:'1',d:'1' }, date: '2026-12-26' };
  const editor = new ExpenseEditor(group('KWD'), expense, () => {}, () => {});
  const result = editor.compute();
  assert.equal(editor.state.entryName, 'Flight 2026');
  assert.equal(editor.state.entryAmount, '1.234');
  assert.equal(result.p.category, 'Travel');
  assert.equal(result.p.amount, 1234);
});
test('legacy mobile drafts retain their currency, payer, category and exclusions', () => {
  const previous = globalThis.localStorage;
  globalThis.localStorage = { ...previous, getItem: () => JSON.stringify({ text: 'Lunch USD 125, Asha paid without Tara', manual: {}, values: {}, mode: 'Equally', splitRevision: 2 }) };
  try {
    const g = { ...group(), rates: { USD: '83' } };
    const editor = new ExpenseEditor(g, null, () => {}, () => {});
    const result = editor.compute();
    assert.equal(result.p.currency, 'USD');
    assert.equal(result.p.amount, 12500);
    assert.equal(result.p.payer, 'Asha');
    assert.equal(result.p.category, 'Food');
    assert.deepEqual(result.people, ['You','Asha']);
    assert.equal(result.valid, true);
  } finally { globalThis.localStorage = previous; }
});
