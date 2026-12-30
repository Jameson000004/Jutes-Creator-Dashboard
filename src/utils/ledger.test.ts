import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_STATE } from '../types/jutes';
import {
  buildDotMatrix,
  buildSettlementLedgerEntries,
  buildTransferLedgerEntries,
  computeMetrics,
  computeWaterfallSplitsMinor,
  deliverableProgress,
  filterLedgerEntries,
  formatDayMonth,
  formatMoney,
  formatShortK,
  nextMilestoneStatus,
  serializeLedgerCsv,
  summarizeLedger,
  validateDealEditInput,
  validateDeliverableLabel,
  validateMilestoneInput,
  validateNewDealInput,
  validateTransferAmount,
} from './ledger';

test('double-entry waterfall split sums strictly to zero delta across rounding edge cases', () => {
  const splitA = computeWaterfallSplitsMinor(25678, 20, 10);
  assert.equal(splitA.grossMinor, 2567800);
  assert.equal(splitA.taxReserveMinor, 513560);
  assert.equal(splitA.commissionEscrowMinor, 256780);
  assert.equal(splitA.operatingMinor, 1797460);
  assert.equal(splitA.ledgerDeltaMinor, 0);

  // Odd cent rounding case (33% + 17% on $100.01)
  const splitB = computeWaterfallSplitsMinor(100.01, 33, 17);
  assert.equal(
    splitB.taxReserveMinor + splitB.commissionEscrowMinor + splitB.operatingMinor,
    splitB.grossMinor,
  );
  assert.equal(splitB.ledgerDeltaMinor, 0);
});

test('computeMetrics separates forecast deals (excluding pitch) from full pipeline', () => {
  const metrics = computeMetrics(INITIAL_STATE);
  assert.equal(metrics.grossIncomeUSD, 25678);
  assert.equal(metrics.txCount, 15);
  // Adidas 10200 + Nothing 6800 + Sony 5000 = 22000 (excludes Notion pitch 3600)
  assert.equal(metrics.forecastTotalUSD, 22000);
  assert.equal(metrics.pipelineTotalUSD, 25600);
  assert.equal(formatShortK(metrics.forecastTotalUSD, 'USD', false), '$22 K');
});

test('settling a deal credits Total Balance and increments transaction count', () => {
  const settledState = {
    ...INITIAL_STATE,
    deals: INITIAL_STATE.deals.map((d) =>
      d.id === 'deal-1' ? { ...d, stage: 'settled' as const } : d,
    ),
  };
  const metrics = computeMetrics(settledState);
  assert.equal(metrics.grossIncomeUSD, 25678 + 10200);
  assert.equal(metrics.txCount, 16);
  assert.equal(metrics.forecastTotalUSD, 11800);
});

test('FX conversion and privacy mask format correctly across USD, GHS, and EUR', () => {
  assert.equal(formatMoney(1000, 'USD', false, 2), '$1,000.00');
  assert.equal(formatMoney(1000, 'GHS', false, 2), 'GH₵15,800.00');
  assert.equal(formatMoney(1000, 'EUR', false, 2), '€920.00');
  assert.equal(formatMoney(1000, 'USD', true, 2), '••••');
  assert.equal(formatShortK(22000, 'USD', true), '•• K');
});

test('dot matrix maps 32 slots and links deals deterministically', () => {
  const cells = buildDotMatrix(
    Array(32).fill(0),
    INITIAL_STATE.deals,
  );
  assert.equal(cells.length, 32);
  assert.equal(cells[2].linkedDeal?.brand, 'Adidas');
  assert.equal(cells[2].kind, 'pending');
});

test('date parsing, milestone cycling, and deliverable progress work accurately', () => {
  assert.deepEqual(formatDayMonth('2026-07-02'), { day: '02', month: 'Jul' });
  assert.equal(nextMilestoneStatus('scheduled'), 'invoiced');
  assert.equal(nextMilestoneStatus('invoiced'), 'paid');
  assert.equal(nextMilestoneStatus('paid'), 'scheduled');
  assert.deepEqual(deliverableProgress(INITIAL_STATE.deals[1]), { done: 1, total: 2, pct: 50 });
});

test('form validators reject invalid deals, edits, deliverables, milestones, and overdraft transfers', () => {
  assert.ok(validateNewDealInput({ brand: '  ', amountUSD: 5000, payoutDate: '2026-07-18' }));
  assert.ok(validateNewDealInput({ brand: 'Nike', amountUSD: 50, payoutDate: '2026-07-18' }));
  assert.equal(validateNewDealInput({ brand: 'Nike', amountUSD: 7500, payoutDate: '2026-07-18' }), null);
  assert.ok(validateDealEditInput({ brand: 'Adidas', campaign: '', invoiceNo: 'INV-1', amountUSD: 500, payoutDate: '2026-07-02' }));
  assert.equal(validateDealEditInput({ brand: 'Adidas', campaign: 'Run', invoiceNo: 'INV-1', amountUSD: 500, payoutDate: '2026-07-02' }), null);
  assert.ok(validateDeliverableLabel('   '));
  assert.equal(validateDeliverableLabel('60s mid-roll'), null);
  assert.ok(validateMilestoneInput('Deposit', 0));
  assert.ok(validateMilestoneInput('Deposit', 120));
  assert.equal(validateMilestoneInput('Deposit', 50), null);
  assert.ok(validateTransferAmount(20000, 17974.6, 'USD'));
  assert.ok(validateTransferAmount(-100, 17974.6, 'USD'));
  assert.equal(validateTransferAmount(1500, 17974.6, 'USD'), null);
});

test('settlement and transfer ledger entries maintain exact minor-unit invariants', () => {
  const settleEntries = buildSettlementLedgerEntries(
    INITIAL_STATE.deals[0],
    20,
    10,
    '2026-12-30T00:00:00.000Z',
    'test-settle',
  );
  assert.equal(settleEntries.length, 3);
  const totalMinor = settleEntries.reduce((s, e) => s + e.amountMinor, 0);
  assert.equal(totalMinor, 1020000);

  const transferEntries = buildTransferLedgerEntries(
    1500,
    'ACH Instant Checking •••• 2644',
    '2026-12-30T00:05:00.000Z',
    'test-tr',
  );
  assert.equal(transferEntries.length, 2);
  const combined = [...transferEntries, ...settleEntries];
  const taxOnly = filterLedgerEntries(combined, 'TAX_RESERVE', '');
  assert.equal(taxOnly.length, 1);
  assert.equal(taxOnly[0].amountUSD, 2040);

  const searchHit = filterLedgerEntries(combined, 'ALL', 'ach instant');
  assert.equal(searchHit.length, 2);

  const summary = summarizeLedger(combined);
  assert.equal(summary.creditsUSD, 10200 + 1500);
  assert.equal(summary.debitsUSD, 1500);
  assert.equal(summary.netUSD, 10200);

  const csv = serializeLedgerCsv(settleEntries);
  assert.match(csv, /^Timestamp,Bucket,Direction,Kind,AmountUSD,Description,Reference/m);
  assert.match(csv, /TAX_RESERVE/);
});
