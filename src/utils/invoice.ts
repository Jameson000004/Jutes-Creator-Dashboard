import {
  BrandDeal,
  CurrencyCode,
  FX_RATES,
  InvoiceDetails,
  InvoiceLineItem,
  PaymentTerms,
} from '../types/jutes';
import { computeWaterfallSplitsMinor } from './ledger';

export interface InvoiceTotals {
  subtotalUSD: number;
  discountUSD: number;
  taxableUSD: number;
  invoiceTaxUSD: number;
  grandTotalUSD: number;
  taxReserveUSD: number;
  mgrSplitUSD: number;
  netTakeHomeUSD: number;
}

const TERM_DAYS: Record<PaymentTerms, number> = {
  'Net 15': 15,
  'Net 30': 30,
  'Net 60': 60,
};

function subtractDaysISO(isoDate: string, days: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return '2026-06-15';
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  dt.setUTCDate(dt.getUTCDate() - days);
  return dt.toISOString().slice(0, 10);
}

function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

export function createDefaultInvoiceDetails(
  deal: BrandDeal,
  senderName = 'Jackson Digital Studio',
  senderEmail = 'billing@jacksondigital.co',
  payoutRailLabel = 'Bank Account •••• 2644',
): InvoiceDetails {
  const existing = deal.invoiceDetails;
  if (existing && Array.isArray(existing.lineItems) && existing.lineItems.length > 0) {
    return existing;
  }

  const defaultItems: InvoiceLineItem[] =
    deal.deliverables.length > 0
      ? (() => {
          const count = deal.deliverables.length;
          const totalCents = Math.round(deal.amountUSD * 100);
          const baseCents = Math.floor(totalCents / count);
          const remainder = totalCents - baseCents * count;
          return deal.deliverables.map((d, idx) => ({
            id: `li-${deal.id}-${idx + 1}`,
            description: `${d.label} (${deal.channel})`,
            qty: 1,
            unitPriceUSD: (baseCents + (idx === 0 ? remainder : 0)) / 100,
          }));
        })()
      : [
          {
            id: `li-${deal.id}-1`,
            description: `${deal.campaign} — ${deal.channel} Sponsorship`,
            qty: 1,
            unitPriceUSD: roundMoney(deal.amountUSD),
          },
        ];

  return {
    senderName: existing?.senderName || senderName,
    senderEmail: existing?.senderEmail || senderEmail,
    senderAddress: existing?.senderAddress || 'Los Angeles, CA · Remote Studio',
    senderTaxId: existing?.senderTaxId || '',
    clientCompany: existing?.clientCompany || deal.brand,
    clientContact: existing?.clientContact || 'Partnerships Team',
    clientEmail:
      existing?.clientEmail ||
      `ap@${deal.brand.toLowerCase().replace(/[^a-z0-9]/g, '') || 'sponsor'}.com`,
    clientAddress: existing?.clientAddress || '',
    poNumber: existing?.poNumber || '',
    issueDate: existing?.issueDate || subtractDaysISO(deal.payoutDate, TERM_DAYS[deal.terms] || 30),
    taxRatePct: existing?.taxRatePct ?? 0,
    discountUSD: existing?.discountUSD ?? 0,
    paymentInstructions:
      existing?.paymentInstructions ||
      `ACH / Wire / Instant Transfer via ${payoutRailLabel}. Reference ${deal.invoiceNo}.`,
    notes:
      existing?.notes ||
      `Thank you for partnering on ${deal.campaign}. Payment due under ${deal.terms} terms.`,
    lineItems: defaultItems,
    syncAmountToDeal: existing?.syncAmountToDeal ?? true,
  };
}

export function computeInvoiceTotals(
  details: InvoiceDetails,
  taxReservePct: number,
  mgrSplitPct: number,
): InvoiceTotals {
  const subtotalCents = details.lineItems.reduce((sum, item) => {
    const qty = Number.isFinite(item.qty) && item.qty > 0 ? item.qty : 0;
    const price = Number.isFinite(item.unitPriceUSD) && item.unitPriceUSD >= 0 ? item.unitPriceUSD : 0;
    return sum + Math.round(qty * price * 100);
  }, 0);

  const subtotalUSD = subtotalCents / 100;
  const rawDiscountCents = Math.round(
    (Number.isFinite(details.discountUSD) && details.discountUSD > 0 ? details.discountUSD : 0) * 100,
  );
  const discountCents = Math.min(subtotalCents, rawDiscountCents);
  const taxableCents = Math.max(0, subtotalCents - discountCents);

  const clampedTaxRate =
    Number.isFinite(details.taxRatePct) ? Math.min(30, Math.max(0, details.taxRatePct)) : 0;
  const invoiceTaxCents = Math.round(taxableCents * (clampedTaxRate / 100));
  const grandTotalCents = taxableCents + invoiceTaxCents;
  const grandTotalUSD = grandTotalCents / 100;

  const splitMinor = computeWaterfallSplitsMinor(
    grandTotalUSD,
    taxReservePct,
    mgrSplitPct,
  );

  return {
    subtotalUSD,
    discountUSD: discountCents / 100,
    taxableUSD: taxableCents / 100,
    invoiceTaxUSD: invoiceTaxCents / 100,
    grandTotalUSD,
    taxReserveUSD: splitMinor.taxReserveMinor / 100,
    mgrSplitUSD: splitMinor.commissionEscrowMinor / 100,
    netTakeHomeUSD: splitMinor.operatingMinor / 100,
  };
}

export function validateInvoiceDetails(details: InvoiceDetails): string | null {
  if (!details.senderName.trim()) return 'Sender / studio name is required.';
  if (!details.clientCompany.trim()) return 'Client company name is required.';
  if (details.clientEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.clientEmail.trim())) {
    return 'Client billing email looks invalid.';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(details.issueDate)) {
    return 'Issue date must use YYYY-MM-DD format.';
  }
  if (!Array.isArray(details.lineItems) || details.lineItems.length === 0) {
    return 'Add at least one invoice line item.';
  }
  for (const item of details.lineItems) {
    if (!item.description.trim()) return 'Every line item needs a description.';
    if (!Number.isFinite(item.qty) || item.qty <= 0) return 'Line item quantity must be greater than zero.';
    if (!Number.isFinite(item.unitPriceUSD) || item.unitPriceUSD < 0) {
      return 'Line item unit price cannot be negative.';
    }
  }
  if (!Number.isFinite(details.taxRatePct) || details.taxRatePct < 0 || details.taxRatePct > 30) {
    return 'Invoice tax rate must be between 0% and 30%.';
  }
  if (!Number.isFinite(details.discountUSD) || details.discountUSD < 0) {
    return 'Discount cannot be negative.';
  }
  return null;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildInvoiceCSV(
  deal: BrandDeal,
  details: InvoiceDetails,
  totals: InvoiceTotals,
  currency: CurrencyCode,
): string {
  const fx = FX_RATES[currency];
  const conv = (usd: number) => (usd * fx.rate).toFixed(2);
  const rows: Array<Array<string | number>> = [
    ['Invoice Number', deal.invoiceNo],
    ['Brand / Client', details.clientCompany],
    ['Client Contact', details.clientContact],
    ['Client Email', details.clientEmail],
    ['PO Number', details.poNumber || 'N/A'],
    ['Sender', details.senderName],
    ['Sender Email', details.senderEmail],
    ['Campaign', deal.campaign],
    ['Channel', deal.channel],
    ['Stage', deal.stage],
    ['Terms', deal.terms],
    ['Issue Date', details.issueDate],
    ['Due Date', deal.payoutDate],
    ['Currency', currency],
    [],
    ['Description', 'Qty', `Unit Price (${currency})`, `Line Total (${currency})`],
    ...details.lineItems.map((item) => [
      item.description,
      item.qty,
      conv(item.unitPriceUSD),
      conv(item.qty * item.unitPriceUSD),
    ]),
    [],
    ['Subtotal', '', '', conv(totals.subtotalUSD)],
    ['Discount', '', '', `-${conv(totals.discountUSD)}`],
    [`Invoice Tax (${details.taxRatePct}%)`, '', '', conv(totals.invoiceTaxUSD)],
    ['Grand Total', '', '', conv(totals.grandTotalUSD)],
    ['Internal Tax Reserve', '', '', conv(totals.taxReserveUSD)],
    ['Manager Commission', '', '', conv(totals.mgrSplitUSD)],
    ['Creator Net Take-Home', '', '', conv(totals.netTakeHomeUSD)],
    [],
    ['Payment Instructions', details.paymentInstructions],
    ['Notes', details.notes],
  ];

  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function buildAllInvoicesCSV(
  deals: BrandDeal[],
  currency: CurrencyCode,
  taxReservePct: number,
  mgrSplitPct: number,
  senderName: string,
  senderEmail: string,
  payoutRailLabel: string,
): string {
  const fx = FX_RATES[currency];
  const conv = (usd: number) => (usd * fx.rate).toFixed(2);
  const header: Array<string> = [
    'Invoice No',
    'Client',
    'Contact Email',
    'PO Number',
    'Campaign',
    'Channel',
    'Stage',
    'Terms',
    'Issue Date',
    'Due Date',
    'Line Items',
    `Subtotal (${currency})`,
    `Discount (${currency})`,
    `Invoice Tax (${currency})`,
    `Grand Total (${currency})`,
    `Net Take-Home (${currency})`,
  ];

  const dataRows = deals.map((deal) => {
    const details = createDefaultInvoiceDetails(deal, senderName, senderEmail, payoutRailLabel);
    const totals = computeInvoiceTotals(details, taxReservePct, mgrSplitPct);
    return [
      deal.invoiceNo,
      details.clientCompany,
      details.clientEmail,
      details.poNumber || '',
      deal.campaign,
      deal.channel,
      deal.stage,
      deal.terms,
      details.issueDate,
      deal.payoutDate,
      String(details.lineItems.length),
      conv(totals.subtotalUSD),
      conv(totals.discountUSD),
      conv(totals.invoiceTaxUSD),
      conv(totals.grandTotalUSD),
      conv(totals.netTakeHomeUSD),
    ];
  });

  return [header, ...dataRows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function buildInvoiceSummaryText(
  deal: BrandDeal,
  details: InvoiceDetails,
  totals: InvoiceTotals,
  currency: CurrencyCode,
): string {
  const fx = FX_RATES[currency];
  const fmt = (usd: number) =>
    `${fx.symbol}${(usd * fx.rate).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  const lines = [
    `INVOICE ${deal.invoiceNo} — ${details.clientCompany}`,
    `Campaign: ${deal.campaign} (${deal.channel})`,
    `From: ${details.senderName} <${details.senderEmail}>`,
    `To: ${details.clientContact} <${details.clientEmail}>`,
    ...(details.poNumber ? [`PO #: ${details.poNumber}`] : []),
    `Issued: ${details.issueDate} | Due: ${deal.payoutDate} (${deal.terms})`,
    '',
    'Line Items:',
    ...details.lineItems.map(
      (item) => `- ${item.description} (${item.qty} × ${fmt(item.unitPriceUSD)}) = ${fmt(item.qty * item.unitPriceUSD)}`,
    ),
    '',
    `Subtotal: ${fmt(totals.subtotalUSD)}`,
    ...(totals.discountUSD > 0 ? [`Discount: -${fmt(totals.discountUSD)}`] : []),
    ...(totals.invoiceTaxUSD > 0 ? [`Tax (${details.taxRatePct}%): ${fmt(totals.invoiceTaxUSD)}`] : []),
    `Total Due: ${fmt(totals.grandTotalUSD)}`,
    '',
    details.paymentInstructions,
  ];
  return lines.join('\n');
}
