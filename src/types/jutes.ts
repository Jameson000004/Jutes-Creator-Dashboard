export type ViewMode =
  | 'app'
  | 'studio'
  | 'ledger'
  | 'cashflow'
  | 'attribution'
  | 'settings'
  | 'landing';
export type TimeWindow = 'This week' | 'This month' | 'Q4';
export type CurrencyCode = 'USD' | 'GHS' | 'EUR';
export type DealStage =
  | 'pitch'
  | 'contract'
  | 'deliverable'
  | 'invoiced'
  | 'settled'
  | 'overdue';
export type ChannelName = 'YouTube' | 'TikTok' | 'Instagram';
export type PaymentTerms = 'Net 15' | 'Net 30' | 'Net 60';
export type MilestoneStatus = 'scheduled' | 'invoiced' | 'paid';
export type LedgerBucket =
  | 'OPERATING'
  | 'TAX_RESERVE'
  | 'COMMISSION_ESCROW'
  | 'EXTERNAL_BANK';
export type LedgerDirection = 'credit' | 'debit';
export type LedgerKind =
  | 'settlement'
  | 'tax_split'
  | 'manager_split'
  | 'transfer'
  | 'expense'
  | 'retainer';

export type ExpenseCategory =
  | 'Software'
  | 'Production'
  | 'Gear'
  | 'Marketing'
  | 'Contractors'
  | 'Travel'
  | 'Other';

export interface OperatingExpense {
  id: string;
  vendor: string;
  category: ExpenseCategory;
  amountUSD: number;
  expenseDate: string;
  notes: string;
  deductible: boolean;
}

export type RetainerCadence = 'monthly' | 'quarterly';
export type RetainerStatus = 'active' | 'paused';

export interface RecurringRetainer {
  id: string;
  brand: string;
  title: string;
  amountUSD: number;
  cadence: RetainerCadence;
  channel: ChannelName;
  nextBillingDate: string;
  status: RetainerStatus;
}

export interface LedgerEntry {
  id: string;
  createdAt: string;
  kind: LedgerKind;
  bucket: LedgerBucket;
  direction: LedgerDirection;
  amountUSD: number;
  amountMinor: number;
  description: string;
  reference?: string;
  dealId?: string;
}

export interface DeliverableItem {
  id: string;
  label: string;
  done: boolean;
}

export interface MilestoneTranche {
  id: string;
  label: string;
  pct: number;
  status: MilestoneStatus;
}

export interface InvoiceLineItem {
  id: string;
  description: string;
  qty: number;
  unitPriceUSD: number;
  sourceExpenseId?: string;
}

export interface InvoiceDetails {
  senderName: string;
  senderEmail: string;
  senderAddress: string;
  senderTaxId: string;
  clientCompany: string;
  clientContact: string;
  clientEmail: string;
  clientAddress: string;
  poNumber: string;
  issueDate: string;
  taxRatePct: number;
  discountUSD: number;
  paymentInstructions: string;
  notes: string;
  lineItems: InvoiceLineItem[];
  syncAmountToDeal: boolean;
}

export interface BrandDeal {
  id: string;
  invoiceNo: string;
  brand: string;
  campaign: string;
  amountUSD: number;
  stage: DealStage;
  terms: PaymentTerms;
  payoutDate: string;
  channel: ChannelName;
  views: string;
  deliverables: DeliverableItem[];
  milestones: MilestoneTranche[];
  invoiceDetails?: InvoiceDetails;
}

export interface PlatformMetric {
  name: ChannelName;
  followers: string;
  delta: string;
  engagement: string;
  views: string;
  connected: boolean;
}

export interface WeeklyVelocityPoint {
  week: string;
  growth: number;
  revUSD: number;
}

export interface WindowBaseMetrics {
  incomeUSD: number;
  expensesUSD: number;
  txIncome: number;
  txExpenses: number;
  toastDelta: string;
  toastText: string;
  dotsIncome: number[];
  dotsExpenses: number[];
}

export interface JutesState {
  view: ViewMode;
  currency: CurrencyCode;
  timeframe: TimeWindow;
  ledgerType: 'income' | 'expenses';
  privacyMasked: boolean;
  taxPct: number;
  mgrPct: number;
  transferOffsetUSD: number;
  deals: BrandDeal[];
  platforms: PlatformMetric[];
  ledger: LedgerEntry[];
  expenses: OperatingExpense[];
  retainers: RecurringRetainer[];
}

export const JUTES_STORAGE_KEY = 'jutes_creator_os_state_v1';

export const FX_RATES: Record<CurrencyCode, { symbol: string; rate: number; label: string }> = {
  USD: { symbol: '$', rate: 1.0, label: 'USD' },
  GHS: { symbol: 'GH₵', rate: 15.8, label: 'GHS' },
  EUR: { symbol: '€', rate: 0.92, label: 'EUR' },
};

export const TIMEFRAMES: TimeWindow[] = ['This week', 'This month', 'Q4'];

export const DEAL_STAGES: Array<'all' | DealStage> = [
  'all',
  'pitch',
  'contract',
  'deliverable',
  'invoiced',
  'settled',
  'overdue',
];

export const WINDOW_BASE: Record<TimeWindow, WindowBaseMetrics> = {
  'This week': {
    incomeUSD: 25678,
    expensesUSD: 4120,
    txIncome: 15,
    txExpenses: 6,
    toastDelta: '+14%',
    toastText: 'upcoming this week',
    dotsIncome: [
      0, 0, 1, 1, 1, 1, 0, 0,
      0, 1, 1, 0, 1, 1, 1, 0,
      0, 0, 0, 1, 1, 0, 1, 0,
      0, 1, 0, 0, 0, 0, 0, 0,
    ],
    dotsExpenses: [
      0, 1, 0, 0, 0, 0, 1, 0,
      1, 0, 0, 1, 0, 0, 0, 0,
      0, 0, 1, 0, 0, 1, 0, 0,
      0, 0, 0, 1, 0, 0, 1, 0,
    ],
  },
  'This month': {
    incomeUSD: 68450,
    expensesUSD: 12840,
    txIncome: 38,
    txExpenses: 14,
    toastDelta: '+24%',
    toastText: 'upcoming this month',
    dotsIncome: [
      1, 1, 1, 0, 1, 1, 1, 0,
      0, 1, 1, 1, 0, 1, 1, 1,
      1, 0, 1, 1, 1, 0, 1, 0,
      0, 1, 0, 1, 1, 0, 0, 1,
    ],
    dotsExpenses: [
      0, 1, 0, 1, 0, 0, 1, 0,
      1, 0, 0, 1, 0, 1, 0, 0,
      0, 0, 1, 0, 1, 0, 0, 1,
      0, 1, 0, 0, 0, 1, 0, 0,
    ],
  },
  Q4: {
    incomeUSD: 194200,
    expensesUSD: 34900,
    txIncome: 112,
    txExpenses: 41,
    toastDelta: '+39%',
    toastText: 'upcoming in Q4',
    dotsIncome: [
      1, 1, 1, 1, 1, 1, 0, 1,
      1, 1, 0, 1, 1, 1, 1, 0,
      0, 1, 1, 1, 0, 1, 1, 1,
      1, 0, 1, 0, 1, 1, 0, 1,
    ],
    dotsExpenses: [
      1, 0, 1, 0, 1, 0, 0, 1,
      0, 1, 0, 0, 1, 0, 1, 0,
      0, 0, 1, 1, 0, 0, 0, 1,
      0, 1, 0, 0, 1, 0, 1, 0,
    ],
  },
};

export const WEEKLY_SERIES: WeeklyVelocityPoint[] = [
  { week: 'W1', growth: 44, revUSD: 4200 },
  { week: 'W2', growth: 56, revUSD: 5800 },
  { week: 'W3', growth: 49, revUSD: 3600 },
  { week: 'W4', growth: 74, revUSD: 9400 },
  { week: 'W5', growth: 66, revUSD: 7200 },
  { week: 'W6', growth: 88, revUSD: 14500 },
  { week: 'W7', growth: 61, revUSD: 6100 },
  { week: 'W8', growth: 79, revUSD: 11200 },
  { week: 'W9', growth: 94, revUSD: 16800 },
  { week: 'W10', growth: 82, revUSD: 12400 },
  { week: 'W11', growth: 90, revUSD: 15900 },
  { week: 'W12', growth: 97, revUSD: 22000 },
];

export const INITIAL_DEALS: BrandDeal[] = [
  {
    id: 'deal-1',
    invoiceNo: 'INV-2026-084',
    brand: 'Adidas',
    campaign: 'Ultraboost Light Run',
    amountUSD: 10200,
    stage: 'invoiced',
    terms: 'Net 15',
    payoutDate: '2026-07-02',
    channel: 'YouTube',
    views: '340K',
    deliverables: [
      { id: 'd1-a', label: '60s Dedicated YouTube Mid-Roll Integration', done: true },
      { id: 'd1-b', label: '2x Vertical Cutdowns for Shorts & Reels', done: true },
      { id: 'd1-c', label: '90-Day Paid Whitelisting Usage Rights', done: true },
    ],
    milestones: [
      { id: 'm1-a', label: '50% Signing Deposit', pct: 50, status: 'paid' },
      { id: 'm1-b', label: '50% Final Delivery (Net 15)', pct: 50, status: 'invoiced' },
    ],
  },
  {
    id: 'deal-2',
    invoiceNo: 'INV-2026-085',
    brand: 'Nothing',
    campaign: 'Phone (3) Teardown',
    amountUSD: 6800,
    stage: 'contract',
    terms: 'Net 30',
    payoutDate: '2026-07-09',
    channel: 'YouTube',
    views: '215K',
    deliverables: [
      { id: 'd2-a', label: '90s Hardware Design & Camera Segment', done: true },
      { id: 'd2-b', label: 'Pinned UTM Description Link', done: false },
    ],
    milestones: [
      { id: 'm2-a', label: '50% Signing Deposit', pct: 50, status: 'paid' },
      { id: 'm2-b', label: '50% Final Delivery (Net 30)', pct: 50, status: 'scheduled' },
    ],
  },
  {
    id: 'deal-3',
    invoiceNo: 'INV-2026-086',
    brand: 'Sony',
    campaign: 'FX3 Cinema Series',
    amountUSD: 5000,
    stage: 'deliverable',
    terms: 'Net 30',
    payoutDate: '2026-07-14',
    channel: 'TikTok',
    views: '890K',
    deliverables: [
      { id: 'd3-a', label: '45s Low-Light Grading Breakdown TikTok', done: true },
      { id: 'd3-b', label: 'Spark Ads Authorization Code (60d)', done: false },
    ],
    milestones: [
      { id: 'm3-a', label: '100% Campaign Completion', pct: 100, status: 'scheduled' },
    ],
  },
  {
    id: 'deal-4',
    invoiceNo: 'INV-2026-087',
    brand: 'Notion',
    campaign: 'Creator OS Launch',
    amountUSD: 3600,
    stage: 'pitch',
    terms: 'Net 30',
    payoutDate: '2026-07-28',
    channel: 'Instagram',
    views: '190K',
    deliverables: [
      { id: 'd4-a', label: '60s Workflow Reel + Carousel', done: false },
    ],
    milestones: [
      { id: 'm4-a', label: '100% Post-Launch Net 30', pct: 100, status: 'scheduled' },
    ],
  },
];

export const INITIAL_PLATFORMS: PlatformMetric[] = [
  {
    name: 'YouTube',
    followers: '122k followers',
    delta: '+120',
    engagement: '6.8%',
    views: '1.42M',
    connected: true,
  },
  {
    name: 'TikTok',
    followers: '804k followers',
    delta: '+220',
    engagement: '9.4%',
    views: '4.85M',
    connected: true,
  },
  {
    name: 'Instagram',
    followers: '310k followers',
    delta: '+95',
    engagement: '5.2%',
    views: '920K',
    connected: true,
  },
];

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Software',
  'Production',
  'Gear',
  'Marketing',
  'Contractors',
  'Travel',
  'Other',
];

export const INITIAL_EXPENSES: OperatingExpense[] = [
  {
    id: 'exp-1',
    vendor: 'Adobe Creative Cloud',
    category: 'Software',
    amountUSD: 89.99,
    expenseDate: '2026-07-04',
    notes: 'Premiere, After Effects & Lightroom suite',
    deductible: true,
  },
  {
    id: 'exp-2',
    vendor: 'FrameCut Editing Co.',
    category: 'Contractors',
    amountUSD: 1200,
    expenseDate: '2026-07-11',
    notes: 'Short-form cutdowns for Adidas & Sony',
    deductible: true,
  },
  {
    id: 'exp-3',
    vendor: 'B&H Lighting Rental',
    category: 'Gear',
    amountUSD: 420,
    expenseDate: '2026-07-18',
    notes: 'Aputure key light & softbox package',
    deductible: true,
  },
];

export const INITIAL_RETAINERS: RecurringRetainer[] = [
  {
    id: 'ret-1',
    brand: 'Notion',
    title: 'Creator Ambassador Series',
    amountUSD: 2500,
    cadence: 'monthly',
    channel: 'YouTube',
    nextBillingDate: '2026-07-01',
    status: 'active',
  },
  {
    id: 'ret-2',
    brand: 'Epidemic Sound',
    title: 'Soundtrack Spotlight',
    amountUSD: 1800,
    cadence: 'quarterly',
    channel: 'TikTok',
    nextBillingDate: '2026-07-22',
    status: 'active',
  },
];

export const INITIAL_STATE: JutesState = {
  view: 'app',
  currency: 'USD',
  timeframe: 'This week',
  ledgerType: 'income',
  privacyMasked: false,
  taxPct: 20,
  mgrPct: 10,
  transferOffsetUSD: 0,
  deals: INITIAL_DEALS,
  platforms: INITIAL_PLATFORMS,
  ledger: [],
  expenses: INITIAL_EXPENSES,
  retainers: INITIAL_RETAINERS,
};
