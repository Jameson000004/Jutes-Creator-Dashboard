import {
  BrandDeal,
  ChannelName,
  CurrencyCode,
  FX_RATES,
  JutesState,
  LedgerBucket,
  LedgerEntry,
  MilestoneStatus,
  OperatingExpense,
  RecurringRetainer,
  RetainerCadence,
  WINDOW_BASE,
  WindowBaseMetrics,
} from '../types/jutes';

export interface SplitBreakdownMinor {
  grossMinor: number;
  taxReserveMinor: number;
  commissionEscrowMinor: number;
  operatingMinor: number;
  /** Always 0: verifies PRD §2.1 double-entry rounding invariant. */
  ledgerDeltaMinor: number;
}

export interface ComputedMetrics {
  win: WindowBaseMetrics;
  settledDeals: BrandDeal[];
  upcomingDeals: BrandDeal[];
  forecastDeals: BrandDeal[];
  /** Contract + deliverable + invoiced + overdue (excludes pitch per PRD §1.1). */
  forecastTotalUSD: number;
  /** All unsettled deals including unweighted pitches. */
  pipelineTotalUSD: number;
  grossIncomeUSD: number;
  expensesUSD: number;
  activeBalanceUSD: number;
  txCount: number;
  taxUSD: number;
  mgrUSD: number;
  netUSD: number;
  splitsMinor: SplitBreakdownMinor;
}

/**
 * Splits a gross amount in integer minor units (cents/kobo) across
 * TAX_RESERVE, COMMISSION_ESCROW, and OPERATING so entries always sum to gross.
 */
export function computeWaterfallSplitsMinor(
  grossUSD: number,
  taxPct: number,
  mgrPct: number,
): SplitBreakdownMinor {
  const safeGrossMinor = Math.max(0, Math.round((Number(grossUSD) || 0) * 100));
  const clampedTax = Math.max(0, Math.min(40, Number(taxPct) || 0));
  const clampedMgr = Math.max(0, Math.min(25, Number(mgrPct) || 0));

  const taxReserveMinor = Math.round((safeGrossMinor * clampedTax) / 100);
  const commissionEscrowMinor = Math.round((safeGrossMinor * clampedMgr) / 100);
  // Remainder (1-2 minor units from rounding) deterministically allocated to OPERATING
  const operatingMinor = Math.max(0, safeGrossMinor - taxReserveMinor - commissionEscrowMinor);
  const allocated = taxReserveMinor + commissionEscrowMinor + operatingMinor;
  const ledgerDeltaMinor =
    taxReserveMinor + commissionEscrowMinor > safeGrossMinor
      ? allocated - safeGrossMinor
      : safeGrossMinor - allocated;

  return {
    grossMinor: safeGrossMinor,
    taxReserveMinor,
    commissionEscrowMinor,
    operatingMinor,
    ledgerDeltaMinor,
  };
}

export function computeMetrics(state: JutesState): ComputedMetrics {
  const win = WINDOW_BASE[state.timeframe] || WINDOW_BASE['This week'];
  const settledDeals = state.deals.filter((d) => d.stage === 'settled');
  const upcomingDeals = state.deals.filter((d) => d.stage !== 'settled');
  const forecastDeals = state.deals.filter(
    (d) =>
      d.stage === 'contract' ||
      d.stage === 'deliverable' ||
      d.stage === 'invoiced' ||
      d.stage === 'overdue',
  );

  const extraSettledUSD = settledDeals.reduce((sum, d) => sum + Number(d.amountUSD || 0), 0);
  const pipelineTotalUSD = upcomingDeals.reduce((sum, d) => sum + Number(d.amountUSD || 0), 0);
  const forecastTotalUSD = forecastDeals.reduce((sum, d) => sum + Number(d.amountUSD || 0), 0);

  const grossIncomeUSD = Math.max(0, win.incomeUSD + extraSettledUSD - state.transferOffsetUSD);
  const expensesUSD = win.expensesUSD + state.transferOffsetUSD;
  const activeBalanceUSD = state.ledgerType === 'income' ? grossIncomeUSD : expensesUSD;
  const txCount =
    (state.ledgerType === 'income' ? win.txIncome : win.txExpenses) + settledDeals.length;

  const splitsMinor = computeWaterfallSplitsMinor(grossIncomeUSD, state.taxPct, state.mgrPct);
  const taxUSD = splitsMinor.taxReserveMinor / 100;
  const mgrUSD = splitsMinor.commissionEscrowMinor / 100;
  const netUSD = splitsMinor.operatingMinor / 100;

  return {
    win,
    settledDeals,
    upcomingDeals,
    forecastDeals,
    forecastTotalUSD,
    pipelineTotalUSD,
    grossIncomeUSD,
    expensesUSD,
    activeBalanceUSD,
    txCount,
    taxUSD,
    mgrUSD,
    netUSD,
    splitsMinor,
  };
}

export function splitMoneyParts(
  usd: number,
  currency: CurrencyCode,
  privacyMasked: boolean,
  decimals = 2,
): { symbol: string; whole: string; frac: string; full: string } {
  const cfg = FX_RATES[currency] || FX_RATES.USD;
  if (privacyMasked) {
    return {
      symbol: '',
      whole: '••••',
      frac: decimals > 0 ? '.••' : '',
      full: '••••',
    };
  }
  const val = Number(usd || 0) * cfg.rate;
  const formatted = val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  if (decimals > 0) {
    const dotIdx = formatted.lastIndexOf('.');
    const whole = formatted.slice(0, dotIdx);
    const frac = formatted.slice(dotIdx);
    return { symbol: cfg.symbol, whole, frac, full: `${cfg.symbol}${formatted}` };
  }
  return { symbol: cfg.symbol, whole: formatted, frac: '', full: `${cfg.symbol}${formatted}` };
}

export function formatMoney(
  usd: number,
  currency: CurrencyCode,
  privacyMasked: boolean,
  decimals = 2,
): string {
  return splitMoneyParts(usd, currency, privacyMasked, decimals).full;
}

export function formatShortK(
  usd: number,
  currency: CurrencyCode,
  privacyMasked: boolean,
): string {
  if (privacyMasked) return '•• K';
  const cfg = FX_RATES[currency] || FX_RATES.USD;
  const val = Number(usd || 0) * cfg.rate;
  if (val >= 1000) {
    return `${cfg.symbol}${Math.round(val / 1000).toLocaleString('en-US')} K`;
  }
  return `${cfg.symbol}${Math.round(val).toLocaleString('en-US')}`;
}

export function formatDayMonth(isoDate: string): { day: string; month: string } {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const parts = String(isoDate || '2026-07-02').split('-');
  const mIdx = Math.max(0, Math.min(11, parseInt(parts[1] || '7', 10) - 1));
  return {
    day: (parts[2] || '02').padStart(2, '0'),
    month: months[mIdx],
  };
}

export function nextMilestoneStatus(current: MilestoneStatus): MilestoneStatus {
  const order: MilestoneStatus[] = ['scheduled', 'invoiced', 'paid'];
  return order[(order.indexOf(current) + 1) % order.length];
}

export function deliverableProgress(deal: BrandDeal): { done: number; total: number; pct: number } {
  const total = deal.deliverables.length;
  if (total === 0) return { done: 0, total: 0, pct: 0 };
  const done = deal.deliverables.filter((item) => item.done).length;
  return { done, total, pct: Math.round((done / total) * 100) };
}

export interface DotMatrixCell {
  index: number;
  kind: 'off' | 'settled' | 'pending';
  linkedDeal?: BrandDeal;
}

export function buildDotMatrix(
  basePattern: number[],
  deals: BrandDeal[],
): DotMatrixCell[] {
  const cells: DotMatrixCell[] = basePattern.slice(0, 32).map((val, index) => ({
    index,
    kind: val === 1 ? 'settled' : 'off',
  }));
  while (cells.length < 32) {
    cells.push({ index: cells.length, kind: 'off' });
  }
  deals.forEach((deal, idx) => {
    const slot = (idx * 5 + 2) % 32;
    cells[slot] = {
      index: slot,
      kind: deal.stage === 'settled' ? 'settled' : 'pending',
      linkedDeal: deal,
    };
  });
  return cells;
}

export function channelMultiplier(channel: 'All' | ChannelName): number {
  if (channel === 'YouTube') return 0.58;
  if (channel === 'TikTok') return 0.28;
  if (channel === 'Instagram') return 0.14;
  return 1;
}

export function effectiveCpmUSD(channel: 'All' | ChannelName): number {
  if (channel === 'TikTok') return 11.4;
  if (channel === 'Instagram') return 19.6;
  if (channel === 'YouTube') return 26.8;
  return 21.4;
}

export function parseViewsCount(viewsLabel: string): number {
  const cleaned = viewsLabel.trim().toUpperCase();
  const num = parseFloat(cleaned);
  if (Number.isNaN(num)) return 0;
  if (cleaned.endsWith('M')) return Math.round(num * 1_000_000);
  if (cleaned.endsWith('K')) return Math.round(num * 1_000);
  return Math.round(num);
}

export function validateNewDealInput(input: {
  brand: string;
  amountUSD: number;
  payoutDate: string;
}): string | null {
  if (!input.brand.trim()) {
    return 'Enter a brand sponsor name.';
  }
  if (!Number.isFinite(input.amountUSD) || input.amountUSD < 100) {
    return 'Deal amount must be at least $100 USD.';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.payoutDate)) {
    return 'Choose a valid settlement date.';
  }
  return null;
}

export function validateTransferAmount(
  rawAmount: number,
  availableUSD: number,
  currency: CurrencyCode,
): string | null {
  if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
    return 'Enter a positive transfer amount.';
  }
  const cfg = FX_RATES[currency] || FX_RATES.USD;
  const usdEquivalent = rawAmount / cfg.rate;
  if (usdEquivalent > availableUSD + 0.001) {
    return `Amount exceeds available net take-home (${formatMoney(availableUSD, currency, false, 2)}).`;
  }
  return null;
}

export function validateDealEditInput(input: {
  brand: string;
  campaign: string;
  invoiceNo: string;
  amountUSD: number;
  payoutDate: string;
}): string | null {
  if (!input.brand.trim()) return 'Enter a brand sponsor name.';
  if (!input.campaign.trim()) return 'Enter a campaign title.';
  if (!input.invoiceNo.trim()) return 'Enter an invoice number.';
  if (!Number.isFinite(input.amountUSD) || input.amountUSD < 100) {
    return 'Deal amount must be at least $100 USD.';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.payoutDate)) {
    return 'Choose a valid settlement date.';
  }
  return null;
}

export function validateDeliverableLabel(label: string): string | null {
  if (!label.trim()) return 'Enter a deliverable description.';
  if (label.trim().length > 140) return 'Deliverable must be 140 characters or fewer.';
  return null;
}

export function validateMilestoneInput(label: string, pct: number): string | null {
  if (!label.trim()) return 'Enter a milestone label.';
  if (!Number.isFinite(pct) || pct <= 0 || pct > 100) {
    return 'Milestone percentage must be between 1 and 100.';
  }
  return null;
}

/**
 * Generates exact minor-unit double-entry journal rows when a brand deal settles.
 * TAX_RESERVE + COMMISSION_ESCROW + OPERATING always sum to deal grossMinor.
 */
export function buildSettlementLedgerEntries(
  deal: BrandDeal,
  taxPct: number,
  mgrPct: number,
  createdAt = new Date().toISOString(),
  idPrefix = `le-${Date.now()}`,
): LedgerEntry[] {
  const splits = computeWaterfallSplitsMinor(deal.amountUSD, taxPct, mgrPct);
  const entries: LedgerEntry[] = [
    {
      id: `${idPrefix}-op`,
      createdAt,
      kind: 'settlement',
      bucket: 'OPERATING',
      direction: 'credit',
      amountMinor: splits.operatingMinor,
      amountUSD: splits.operatingMinor / 100,
      description: `${deal.brand} net creator take-home`,
      reference: deal.invoiceNo,
      dealId: deal.id,
    },
  ];
  if (splits.taxReserveMinor > 0) {
    entries.push({
      id: `${idPrefix}-tax`,
      createdAt,
      kind: 'tax_split',
      bucket: 'TAX_RESERVE',
      direction: 'credit',
      amountMinor: splits.taxReserveMinor,
      amountUSD: splits.taxReserveMinor / 100,
      description: `${deal.brand} tax reserve (${taxPct}%)`,
      reference: deal.invoiceNo,
      dealId: deal.id,
    });
  }
  if (splits.commissionEscrowMinor > 0) {
    entries.push({
      id: `${idPrefix}-mgr`,
      createdAt,
      kind: 'manager_split',
      bucket: 'COMMISSION_ESCROW',
      direction: 'credit',
      amountMinor: splits.commissionEscrowMinor,
      amountUSD: splits.commissionEscrowMinor / 100,
      description: `${deal.brand} manager split (${mgrPct}%)`,
      reference: deal.invoiceNo,
      dealId: deal.id,
    });
  }
  return entries;
}

/**
 * Records a payout transfer leaving OPERATING and crediting the external bank rail.
 */
export function buildTransferLedgerEntries(
  usdAmount: number,
  rail: string,
  createdAt = new Date().toISOString(),
  idPrefix = `tr-${Date.now()}`,
): LedgerEntry[] {
  const amountMinor = Math.max(0, Math.round((Number(usdAmount) || 0) * 100));
  if (amountMinor === 0) return [];
  return [
    {
      id: `${idPrefix}-out`,
      createdAt,
      kind: 'transfer',
      bucket: 'OPERATING',
      direction: 'debit',
      amountMinor,
      amountUSD: amountMinor / 100,
      description: 'Instant payout transfer out',
      reference: rail,
    },
    {
      id: `${idPrefix}-in`,
      createdAt,
      kind: 'transfer',
      bucket: 'EXTERNAL_BANK',
      direction: 'credit',
      amountMinor,
      amountUSD: amountMinor / 100,
      description: 'Received on external payout rail',
      reference: rail,
    },
  ];
}

export function filterLedgerEntries(
  entries: LedgerEntry[],
  bucketFilter: 'ALL' | LedgerBucket,
  searchQuery: string,
): LedgerEntry[] {
  const q = searchQuery.trim().toLowerCase();
  return entries.filter((entry) => {
    if (bucketFilter !== 'ALL' && entry.bucket !== bucketFilter) return false;
    if (!q) return true;
    return (
      entry.description.toLowerCase().includes(q) ||
      (entry.reference || '').toLowerCase().includes(q) ||
      entry.bucket.toLowerCase().includes(q)
    );
  });
}

export function summarizeLedger(entries: LedgerEntry[]): {
  creditsUSD: number;
  debitsUSD: number;
  netUSD: number;
} {
  let creditMinor = 0;
  let debitMinor = 0;
  for (const entry of entries) {
    if (entry.direction === 'credit') creditMinor += entry.amountMinor;
    else debitMinor += entry.amountMinor;
  }
  return {
    creditsUSD: creditMinor / 100,
    debitsUSD: debitMinor / 100,
    netUSD: (creditMinor - debitMinor) / 100,
  };
}

export function serializeStateExport(state: JutesState): string {
  return JSON.stringify(
    {
      app: 'Jutes Creator Financial OS',
      version: 1,
      exportedAt: new Date().toISOString(),
      state,
    },
    null,
    2,
  );
}

export function serializeLedgerCsv(entries: LedgerEntry[]): string {
  const esc = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
  const header = ['Timestamp', 'Bucket', 'Direction', 'Kind', 'AmountUSD', 'Description', 'Reference'].join(',');
  const rows = entries.map((e) =>
    [
      esc(e.createdAt),
      esc(e.bucket),
      esc(e.direction),
      esc(e.kind),
      (e.direction === 'debit' ? -e.amountUSD : e.amountUSD).toFixed(2),
      esc(e.description),
      esc(e.reference || ''),
    ].join(','),
  );
  return [header, ...rows].join('\n');
}

export function validateExpenseInput(input: {
  vendor: string;
  amountUSD: number;
  expenseDate: string;
}): string | null {
  if (!input.vendor.trim()) return 'Enter a vendor or description.';
  if (!Number.isFinite(input.amountUSD) || input.amountUSD <= 0) {
    return 'Expense amount must be greater than $0.';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.expenseDate)) {
    return 'Choose a valid expense date.';
  }
  return null;
}

export function validateRetainerInput(input: {
  brand: string;
  title: string;
  amountUSD: number;
  nextBillingDate: string;
}): string | null {
  if (!input.brand.trim()) return 'Enter a retainer brand name.';
  if (!input.title.trim()) return 'Enter a retainer deliverable title.';
  if (!Number.isFinite(input.amountUSD) || input.amountUSD < 50) {
    return 'Retainer value must be at least $50 USD.';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.nextBillingDate)) {
    return 'Choose a valid next billing date.';
  }
  return null;
}

export function buildExpenseLedgerEntry(
  expense: OperatingExpense,
  createdAt = new Date().toISOString(),
  idPrefix = `exp-le-${Date.now()}`,
): LedgerEntry {
  const amountMinor = Math.max(0, Math.round((Number(expense.amountUSD) || 0) * 100));
  return {
    id: `${idPrefix}-out`,
    createdAt,
    kind: 'expense',
    bucket: 'OPERATING',
    direction: 'debit',
    amountMinor,
    amountUSD: amountMinor / 100,
    description: `${expense.vendor} (${expense.category})`,
    reference: expense.deductible ? 'Tax Deductible' : 'Operating',
  };
}

export function buildRetainerLedgerEntries(
  retainer: RecurringRetainer,
  taxPct: number,
  mgrPct: number,
  createdAt = new Date().toISOString(),
  idPrefix = `ret-le-${Date.now()}`,
): LedgerEntry[] {
  const splits = computeWaterfallSplitsMinor(retainer.amountUSD, taxPct, mgrPct);
  const entries: LedgerEntry[] = [
    {
      id: `${idPrefix}-op`,
      createdAt,
      kind: 'retainer',
      bucket: 'OPERATING',
      direction: 'credit',
      amountMinor: splits.operatingMinor,
      amountUSD: splits.operatingMinor / 100,
      description: `${retainer.brand} retainer take-home`,
      reference: retainer.cadence === 'monthly' ? 'Monthly Retainer' : 'Quarterly Retainer',
    },
  ];
  if (splits.taxReserveMinor > 0) {
    entries.push({
      id: `${idPrefix}-tax`,
      createdAt,
      kind: 'tax_split',
      bucket: 'TAX_RESERVE',
      direction: 'credit',
      amountMinor: splits.taxReserveMinor,
      amountUSD: splits.taxReserveMinor / 100,
      description: `${retainer.brand} retainer tax (${taxPct}%)`,
      reference: retainer.cadence === 'monthly' ? 'Monthly Retainer' : 'Quarterly Retainer',
    });
  }
  if (splits.commissionEscrowMinor > 0) {
    entries.push({
      id: `${idPrefix}-mgr`,
      createdAt,
      kind: 'manager_split',
      bucket: 'COMMISSION_ESCROW',
      direction: 'credit',
      amountMinor: splits.commissionEscrowMinor,
      amountUSD: splits.commissionEscrowMinor / 100,
      description: `${retainer.brand} retainer split (${mgrPct}%)`,
      reference: retainer.cadence === 'monthly' ? 'Monthly Retainer' : 'Quarterly Retainer',
    });
  }
  return entries;
}

export function advanceRetainerDate(isoDate: string, cadence: RetainerCadence): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return isoDate;
  const [y, m, d] = parts;
  const monthsToAdd = cadence === 'quarterly' ? 3 : 1;
  const next = new Date(Date.UTC(y, m - 1 + monthsToAdd, d));
  const yy = next.getUTCFullYear();
  const mm = String(next.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(next.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function computeExpenseAndRetainerTotals(
  expenses: OperatingExpense[],
  retainers: RecurringRetainer[],
): {
  totalExpensesUSD: number;
  deductibleExpensesUSD: number;
  monthlyRecurringUSD: number;
  activeRetainerCount: number;
} {
  let totalMinor = 0;
  let deductibleMinor = 0;
  for (const e of expenses) {
    const m = Math.round((Number(e.amountUSD) || 0) * 100);
    totalMinor += m;
    if (e.deductible) deductibleMinor += m;
  }
  let monthlyMinor = 0;
  let activeRetainerCount = 0;
  for (const r of retainers) {
    if (r.status !== 'active') continue;
    activeRetainerCount += 1;
    const m = Math.round((Number(r.amountUSD) || 0) * 100);
    monthlyMinor += r.cadence === 'quarterly' ? Math.round(m / 3) : m;
  }
  return {
    totalExpensesUSD: totalMinor / 100,
    deductibleExpensesUSD: deductibleMinor / 100,
    monthlyRecurringUSD: monthlyMinor / 100,
    activeRetainerCount,
  };
}

export type CashflowEventKind = 'deal' | 'retainer' | 'expense';

export interface CashflowEvent {
  id: string;
  date: string;
  kind: CashflowEventKind;
  title: string;
  subtitle: string;
  amountUSD: number;
  dealId?: string;
}

export interface CalendarDayCell {
  isoDate: string;
  day: number;
  inCurrentMonth: boolean;
  events: CashflowEvent[];
  netUSD: number;
}

export function buildMonthlyCashflowCalendar(
  year: number,
  monthZeroIndexed: number,
  deals: BrandDeal[],
  retainers: RecurringRetainer[],
  expenses: OperatingExpense[],
): CalendarDayCell[] {
  const byDate = new Map<string, CashflowEvent[]>();
  const pushEvent = (ev: CashflowEvent) => {
    const list = byDate.get(ev.date) || [];
    list.push(ev);
    byDate.set(ev.date, list);
  };

  for (const d of deals) {
    pushEvent({
      id: `cf-deal-${d.id}`,
      date: d.payoutDate,
      kind: 'deal',
      title: d.brand,
      subtitle: `${d.stage} · ${d.terms}`,
      amountUSD: d.amountUSD,
      dealId: d.id,
    });
  }
  for (const r of retainers) {
    if (r.status !== 'active') continue;
    pushEvent({
      id: `cf-ret-${r.id}`,
      date: r.nextBillingDate,
      kind: 'retainer',
      title: r.brand,
      subtitle: `${r.cadence} retainer`,
      amountUSD: r.amountUSD,
    });
  }
  for (const e of expenses) {
    pushEvent({
      id: `cf-exp-${e.id}`,
      date: e.expenseDate,
      kind: 'expense',
      title: e.vendor,
      subtitle: e.category,
      amountUSD: -Math.abs(e.amountUSD),
    });
  }

  const firstOfMonth = new Date(Date.UTC(year, monthZeroIndexed, 1));
  const startWeekday = firstOfMonth.getUTCDay(); // 0 = Sun
  const daysInMonth = new Date(Date.UTC(year, monthZeroIndexed + 1, 0)).getUTCDate();
  const totalCells = Math.ceil((startWeekday + daysInMonth) / 7) * 7;

  const cells: CalendarDayCell[] = [];
  for (let i = 0; i < totalCells; i += 1) {
    const d = new Date(Date.UTC(year, monthZeroIndexed, 1 - startWeekday + i));
    const yy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    const isoDate = `${yy}-${mm}-${dd}`;
    const events = byDate.get(isoDate) || [];
    const netUSD = events.reduce((sum, ev) => sum + ev.amountUSD, 0);
    cells.push({
      isoDate,
      day: d.getUTCDate(),
      inCurrentMonth: d.getUTCMonth() === monthZeroIndexed,
      events,
      netUSD,
    });
  }
  return cells;
}
