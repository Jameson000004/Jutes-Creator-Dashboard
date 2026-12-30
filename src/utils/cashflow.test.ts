import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_DEALS, INITIAL_EXPENSES, INITIAL_RETAINERS } from '../types/jutes.ts';
import {
  advanceRetainerDate,
  buildExpenseLedgerEntry,
  buildMonthlyCashflowCalendar,
  buildRetainerLedgerEntries,
  computeExpenseAndRetainerTotals,
  validateExpenseInput,
  validateRetainerInput,
} from './ledger.ts';

test('expense and retainer validators guard invalid inputs', () => {
  assert.ok(validateExpenseInput({ vendor: '', amountUSD: 50, expenseDate: '2026-07-01' }));
  assert.ok(validateExpenseInput({ vendor: 'Adobe', amountUSD: 0, expenseDate: '2026-07-01' }));
  assert.ok(validateExpenseInput({ vendor: 'Adobe', amountUSD: 50, expenseDate: 'bad' }));
  assert.equal(
    validateExpenseInput({ vendor: 'Adobe', amountUSD: 50, expenseDate: '2026-07-01' }),
    null,
  );

  assert.ok(
    validateRetainerInput({
      brand: 'Notion',
      title: '',
      amountUSD: 2000,
      nextBillingDate: '2026-07-01',
    }),
  );
  assert.ok(
    validateRetainerInput({
      brand: 'Notion',
      title: 'Monthly',
      amountUSD: 10,
      nextBillingDate: '2026-07-01',
    }),
  );
  assert.equal(
    validateRetainerInput({
      brand: 'Notion',
      title: 'Monthly',
      amountUSD: 2500,
      nextBillingDate: '2026-07-01',
    }),
    null,
  );
});

test('retainer ledger entries preserve exact minor-unit split invariants and advance dates', () => {
  const entries = buildRetainerLedgerEntries(
    INITIAL_RETAINERS[0],
    25,
    15,
    '2026-07-01T10:00:00.000Z',
    'ret-test',
  );
  const sumMinor = entries.reduce((acc, e) => acc + e.amountMinor, 0);
  assert.equal(sumMinor, Math.round(INITIAL_RETAINERS[0].amountUSD * 100));
  assert.equal(entries.length, 3);

  const expEntry = buildExpenseLedgerEntry(INITIAL_EXPENSES[0], '2026-07-04T10:00:00.000Z', 'exp-test');
  assert.equal(expEntry.direction, 'debit');
  assert.equal(expEntry.bucket, 'OPERATING');
  assert.equal(expEntry.amountMinor, 8999);

  assert.equal(advanceRetainerDate('2026-07-01', 'monthly'), '2026-08-01');
  assert.equal(advanceRetainerDate('2026-07-22', 'quarterly'), '2026-10-22');
});

test('computeExpenseAndRetainerTotals and monthly cashflow calendar aggregate events', () => {
  const totals = computeExpenseAndRetainerTotals(INITIAL_EXPENSES, INITIAL_RETAINERS);
  assert.equal(totals.totalExpensesUSD, 1709.99);
  assert.equal(totals.deductibleExpensesUSD, 1709.99);
  assert.equal(totals.activeRetainerCount, 2);
  assert.equal(totals.monthlyRecurringUSD, 3100);

  const cells = buildMonthlyCashflowCalendar(
    2026,
    6, // July
    INITIAL_DEALS,
    INITIAL_RETAINERS,
    INITIAL_EXPENSES,
  );
  assert.equal(cells.length % 7, 0);
  const jul2 = cells.find((c) => c.isoDate === '2026-07-02');
  assert.ok(jul2);
  assert.equal(jul2.events[0]?.title, 'Adidas');
  const jul4 = cells.find((c) => c.isoDate === '2026-07-04');
  assert.ok(jul4);
  assert.equal(jul4.netUSD, -89.99);
});
