import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_DEALS } from '../types/jutes';
import {
  buildAllInvoicesCSV,
  buildInvoiceCSV,
  buildInvoiceSummaryText,
  computeInvoiceTotals,
  createDefaultInvoiceDetails,
  validateInvoiceDetails,
} from './invoice';

test('createDefaultInvoiceDetails splits deal total exactly across deliverables', () => {
  const deal = INITIAL_DEALS[0]; // $10,200 across 3 deliverables
  const details = createDefaultInvoiceDetails(deal, 'Test Studio', 'hi@test.co', 'Bank •••• 1234');
  assert.equal(details.clientCompany, deal.brand);
  assert.equal(details.lineItems.length, deal.deliverables.length);
  const totals = computeInvoiceTotals(details, 20, 10);
  assert.equal(totals.subtotalUSD, deal.amountUSD);
  assert.equal(totals.grandTotalUSD, deal.amountUSD);
  assert.equal(totals.taxReserveUSD, 2040);
  assert.equal(totals.mgrSplitUSD, 1020);
  assert.equal(totals.netTakeHomeUSD, 7140);
});

test('computeInvoiceTotals applies discount, invoice tax rate, and exact split waterfall', () => {
  const deal = INITIAL_DEALS[1];
  const details = createDefaultInvoiceDetails(deal);
  details.lineItems = [
    { id: '1', description: 'YouTube Video Integration', qty: 2, unitPriceUSD: 2500 },
    { id: '2', description: 'Studio Lighting Reimbursement', qty: 1, unitPriceUSD: 200 },
  ];
  details.discountUSD = 200;
  details.taxRatePct = 10;

  const totals = computeInvoiceTotals(details, 25, 10);
  assert.equal(totals.subtotalUSD, 5200);
  assert.equal(totals.discountUSD, 200);
  assert.equal(totals.taxableUSD, 5000);
  assert.equal(totals.invoiceTaxUSD, 500);
  assert.equal(totals.grandTotalUSD, 5500);
  assert.equal(totals.taxReserveUSD, 1375);
  assert.equal(totals.mgrSplitUSD, 550);
  assert.equal(totals.netTakeHomeUSD, 3575);
});

test('validateInvoiceDetails rejects empty line items, invalid email, and out-of-range tax', () => {
  const deal = INITIAL_DEALS[0];
  const valid = createDefaultInvoiceDetails(deal);
  assert.equal(validateInvoiceDetails(valid), null);

  assert.match(
    validateInvoiceDetails({ ...valid, clientEmail: 'bad-email' }) || '',
    /email/i,
  );
  assert.match(
    validateInvoiceDetails({ ...valid, lineItems: [] }) || '',
    /line item/i,
  );
  assert.match(
    validateInvoiceDetails({ ...valid, taxRatePct: 45 }) || '',
    /tax rate/i,
  );
});

test('CSV and summary text exports escape commas and include FX-converted totals', () => {
  const deal = INITIAL_DEALS[0];
  const details = createDefaultInvoiceDetails(deal);
  details.clientCompany = 'Adidas, Inc.';
  details.poNumber = 'PO-90210';
  const totals = computeInvoiceTotals(details, 20, 10);

  const csv = buildInvoiceCSV(deal, details, totals, 'EUR');
  assert.match(csv, /"Adidas, Inc\."/);
  assert.match(csv, /PO-90210/);
  assert.match(csv, /Grand Total,,,9384\.00/);

  const allCsv = buildAllInvoicesCSV(
    INITIAL_DEALS,
    'USD',
    20,
    10,
    'Creator Studio',
    'studio@example.com',
    'Bank •••• 2644',
  );
  const lines = allCsv.split('\n');
  assert.equal(lines.length, INITIAL_DEALS.length + 1);

  const summary = buildInvoiceSummaryText(deal, details, totals, 'USD');
  assert.match(summary, /INVOICE INV-2026-084/);
  assert.match(summary, /Total Due: \$10,200\.00/);
});
