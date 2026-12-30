import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Pause,
  Pencil,
  Play,
  Plus,
  Receipt,
  Repeat,
  Trash2,
  X,
} from 'lucide-react';
import {
  ChannelName,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  JutesState,
  OperatingExpense,
  RecurringRetainer,
  RetainerCadence,
  RetainerStatus,
} from '../types/jutes';
import {
  buildMonthlyCashflowCalendar,
  computeExpenseAndRetainerTotals,
  formatMoney,
  validateExpenseInput,
  validateRetainerInput,
} from '../utils/ledger';
import { HoverGlowCard } from './HoverGlowCard';

interface CashflowViewProps {
  state: JutesState;
  initialAction?: 'expense' | 'retainer' | null;
  onConsumeInitialAction?: () => void;
  onOpenDealInStudio: (dealId: string) => void;
  onCreateExpense: (
    input: Omit<OperatingExpense, 'id'>,
    logToLedger: boolean,
  ) => void;
  onUpdateExpense: (id: string, input: Omit<OperatingExpense, 'id'>) => void;
  onDeleteExpense: (id: string) => void;
  onCreateRetainer: (input: Omit<RecurringRetainer, 'id'>) => void;
  onUpdateRetainer: (id: string, input: Omit<RecurringRetainer, 'id'>) => void;
  onDeleteRetainer: (id: string) => void;
  onToggleRetainerStatus: (id: string) => void;
  onRecordRetainerPayout: (id: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const CHANNELS: ChannelName[] = ['YouTube', 'TikTok', 'Instagram'];

export function CashflowView({
  state,
  initialAction,
  onConsumeInitialAction,
  onOpenDealInStudio,
  onCreateExpense,
  onUpdateExpense,
  onDeleteExpense,
  onCreateRetainer,
  onUpdateRetainer,
  onDeleteRetainer,
  onToggleRetainerStatus,
  onRecordRetainerPayout,
}: CashflowViewProps) {
  // Default to July 2026 so seeded deals, retainers, and operating expenses appear immediately
  const [viewYear, setViewYear] = useState(2026);
  const [viewMonth, setViewMonth] = useState(6); // 0-indexed July
  const [selectedIso, setSelectedIso] = useState('2026-07-02');
  const [activeTab, setActiveTab] = useState<'expenses' | 'retainers'>(() =>
    initialAction === 'retainer' ? 'retainers' : 'expenses',
  );

  // Expense form state
  const [showExpenseForm, setShowExpenseForm] = useState(() => initialAction === 'expense');
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [expVendor, setExpVendor] = useState('');
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('Software');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState('2026-07-15');
  const [expNotes, setExpNotes] = useState('');
  const [expDeductible, setExpDeductible] = useState(true);
  const [expLogToLedger, setExpLogToLedger] = useState(true);
  const [expError, setExpError] = useState<string | null>(null);
  const [confirmDeleteExpId, setConfirmDeleteExpId] = useState<string | null>(null);

  // Retainer form state
  const [showRetainerForm, setShowRetainerForm] = useState(() => initialAction === 'retainer');
  const [editingRetainerId, setEditingRetainerId] = useState<string | null>(null);
  const [retBrand, setRetBrand] = useState('');
  const [retTitle, setRetTitle] = useState('');
  const [retAmount, setRetAmount] = useState('');
  const [retCadence, setRetCadence] = useState<RetainerCadence>('monthly');
  const [retChannel, setRetChannel] = useState<ChannelName>('YouTube');
  const [retDate, setRetDate] = useState('2026-08-01');
  const [retStatus, setRetStatus] = useState<RetainerStatus>('active');
  const [retError, setRetError] = useState<string | null>(null);
  const [confirmDeleteRetId, setConfirmDeleteRetId] = useState<string | null>(null);

  React.useEffect(() => {
    if (!initialAction) return;
    if (initialAction === 'expense') {
      setActiveTab('expenses');
      setShowExpenseForm(true);
      setEditingExpenseId(null);
    } else if (initialAction === 'retainer') {
      setActiveTab('retainers');
      setShowRetainerForm(true);
      setEditingRetainerId(null);
    }
    onConsumeInitialAction?.();
  }, [initialAction, onConsumeInitialAction]);

  const totals = useMemo(
    () => computeExpenseAndRetainerTotals(state.expenses, state.retainers),
    [state.expenses, state.retainers],
  );

  const calendarCells = useMemo(
    () =>
      buildMonthlyCashflowCalendar(
        viewYear,
        viewMonth,
        state.deals,
        state.retainers,
        state.expenses,
      ),
    [viewYear, viewMonth, state.deals, state.retainers, state.expenses],
  );

  const monthNetScheduledUSD = useMemo(
    () =>
      calendarCells
        .filter((c) => c.inCurrentMonth)
        .reduce((sum, c) => sum + c.netUSD, 0),
    [calendarCells],
  );

  const selectedCell =
    calendarCells.find((c) => c.isoDate === selectedIso) ||
    calendarCells.find((c) => c.inCurrentMonth && c.events.length > 0) ||
    calendarCells.find((c) => c.inCurrentMonth);

  const stepMonth = (delta: number) => {
    const next = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(next.getUTCFullYear());
    setViewMonth(next.getUTCMonth());
  };

  const resetToJuly2026 = () => {
    setViewYear(2026);
    setViewMonth(6);
    setSelectedIso('2026-07-02');
  };

  const resetExpenseForm = () => {
    setEditingExpenseId(null);
    setExpVendor('');
    setExpCategory('Software');
    setExpAmount('');
    setExpDate(selectedCell?.isoDate || '2026-07-15');
    setExpNotes('');
    setExpDeductible(true);
    setExpLogToLedger(true);
    setExpError(null);
  };

  const startEditExpense = (exp: OperatingExpense) => {
    setActiveTab('expenses');
    setEditingExpenseId(exp.id);
    setExpVendor(exp.vendor);
    setExpCategory(exp.category);
    setExpAmount(String(exp.amountUSD));
    setExpDate(exp.expenseDate);
    setExpNotes(exp.notes);
    setExpDeductible(exp.deductible);
    setExpLogToLedger(false);
    setExpError(null);
    setShowExpenseForm(true);
  };

  const handleExpenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amountUSD = Number(expAmount);
    const err = validateExpenseInput({
      vendor: expVendor,
      amountUSD,
      expenseDate: expDate,
    });
    if (err) {
      setExpError(err);
      return;
    }
    const payload: Omit<OperatingExpense, 'id'> = {
      vendor: expVendor.trim(),
      category: expCategory,
      amountUSD: Math.round(amountUSD * 100) / 100,
      expenseDate: expDate,
      notes: expNotes.trim(),
      deductible: expDeductible,
    };
    if (editingExpenseId) {
      onUpdateExpense(editingExpenseId, payload);
    } else {
      onCreateExpense(payload, expLogToLedger);
    }
    setSelectedIso(expDate);
    resetExpenseForm();
    setShowExpenseForm(false);
  };

  const resetRetainerForm = () => {
    setEditingRetainerId(null);
    setRetBrand('');
    setRetTitle('');
    setRetAmount('');
    setRetCadence('monthly');
    setRetChannel('YouTube');
    setRetDate('2026-08-01');
    setRetStatus('active');
    setRetError(null);
  };

  const startEditRetainer = (ret: RecurringRetainer) => {
    setActiveTab('retainers');
    setEditingRetainerId(ret.id);
    setRetBrand(ret.brand);
    setRetTitle(ret.title);
    setRetAmount(String(ret.amountUSD));
    setRetCadence(ret.cadence);
    setRetChannel(ret.channel);
    setRetDate(ret.nextBillingDate);
    setRetStatus(ret.status);
    setRetError(null);
    setShowRetainerForm(true);
  };

  const handleRetainerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amountUSD = Number(retAmount);
    const err = validateRetainerInput({
      brand: retBrand,
      title: retTitle,
      amountUSD,
      nextBillingDate: retDate,
    });
    if (err) {
      setRetError(err);
      return;
    }
    const payload: Omit<RecurringRetainer, 'id'> = {
      brand: retBrand.trim(),
      title: retTitle.trim(),
      amountUSD: Math.round(amountUSD * 100) / 100,
      cadence: retCadence,
      channel: retChannel,
      nextBillingDate: retDate,
      status: retStatus,
    };
    if (editingRetainerId) {
      onUpdateRetainer(editingRetainerId, payload);
    } else {
      onCreateRetainer(payload);
    }
    setSelectedIso(retDate);
    resetRetainerForm();
    setShowRetainerForm(false);
  };

  const formatSelectedDateLabel = (iso: string) => {
    const parts = iso.split('-').map(Number);
    if (parts.length !== 3) return iso;
    const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    return d.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    });
  };

  return (
    <main className="max-w-[1260px] mx-auto px-3 sm:px-6 pt-3 pb-16 space-y-5">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1
            className="font-display font-bold text-[#121318] dark:text-[#F8FAFC] tracking-tight leading-[1.06]"
            style={{ fontSize: 'clamp(1.65rem, 3vw, 2.3rem)' }}
          >
            Cashflow Calendar
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-200/85 mt-1">
            Track scheduled brand payouts, recurring retainers, and operating expenses on one timeline.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab('expenses');
              resetExpenseForm();
              setShowExpenseForm(true);
              setShowRetainerForm(false);
            }}
            className="px-4 py-2.5 rounded-full bg-[#121318] text-[#F8FAFC] hover:bg-[#1E222D] dark:bg-white dark:text-[#070709] text-xs font-semibold dark:hover:bg-zinc-200 min-h-[42px] inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.97] transition-all"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Log Expense</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('retainers');
              resetRetainerForm();
              setShowRetainerForm(true);
              setShowExpenseForm(false);
            }}
            className="px-4 py-2.5 rounded-full jutes-glass text-[#121318] dark:text-white text-xs font-semibold hover:border-slate-900/30 dark:hover:border-white/30 min-h-[42px] inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.97] transition-all"
          >
            <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add Retainer</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <HoverGlowCard className="jutes-glass rounded-[22px] p-4 sm:p-5">
          <div className="text-xs text-slate-600 dark:text-zinc-300 relative z-10">Monthly Recurring</div>
          <div
            data-testid="cf-kpi-recurring"
            className="dot-numeral text-xl sm:text-2xl text-blue-700 dark:text-[#80BAFF] mt-1.5 relative z-10"
          >
            {formatMoney(totals.monthlyRecurringUSD, state.currency, state.privacyMasked, 0)}
          </div>
          <div className="text-[11px] font-mono-ledger text-slate-600 dark:text-zinc-300/90 mt-1 relative z-10">
            {totals.activeRetainerCount} active retainer
            {totals.activeRetainerCount === 1 ? '' : 's'}
          </div>
        </HoverGlowCard>

        <HoverGlowCard className="jutes-glass rounded-[22px] p-4 sm:p-5">
          <div className="text-xs text-slate-600 dark:text-zinc-300 relative z-10">Operating Expenses</div>
          <div
            data-testid="cf-kpi-expenses"
            className="dot-numeral text-xl sm:text-2xl text-pink-700 dark:text-[#FF7EB3] mt-1.5 relative z-10"
          >
            {formatMoney(totals.totalExpensesUSD, state.currency, state.privacyMasked, 2)}
          </div>
          <div className="text-[11px] font-mono-ledger text-slate-600 dark:text-zinc-300/90 mt-1 relative z-10">
            {state.expenses.length} logged item{state.expenses.length === 1 ? '' : 's'}
          </div>
        </HoverGlowCard>

        <HoverGlowCard className="jutes-glass rounded-[22px] p-4 sm:p-5">
          <div className="text-xs text-slate-600 dark:text-zinc-300 relative z-10">Tax Deductible</div>
          <div className="dot-numeral text-xl sm:text-2xl text-emerald-700 dark:text-emerald-300 mt-1.5 relative z-10">
            {formatMoney(totals.deductibleExpensesUSD, state.currency, state.privacyMasked, 2)}
          </div>
          <div className="text-[11px] font-mono-ledger text-slate-600 dark:text-zinc-300/90 mt-1 relative z-10">
            Write-off eligible
          </div>
        </HoverGlowCard>

        <HoverGlowCard className="jutes-glass rounded-[22px] p-4 sm:p-5">
          <div className="text-xs text-slate-600 dark:text-zinc-300 relative z-10">
            Net Scheduled ({MONTH_NAMES[viewMonth].slice(0, 3)})
          </div>
          <div
            className={`dot-numeral text-xl sm:text-2xl mt-1.5 relative z-10 ${
              monthNetScheduledUSD >= 0
                ? 'text-[#121318] dark:text-white'
                : 'text-rose-700 dark:text-rose-300'
            }`}
          >
            {formatMoney(monthNetScheduledUSD, state.currency, state.privacyMasked, 0)}
          </div>
          <div className="text-[11px] font-mono-ledger text-slate-600 dark:text-zinc-300/90 mt-1 relative z-10">
            Deals + retainers − expenses
          </div>
        </HoverGlowCard>
      </div>

      {/* Calendar + Selected Day Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] gap-4">
        <section className="jutes-glass rounded-[24px] p-4 sm:p-5 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-blue-700 dark:text-[#80BAFF]" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold text-[#121318] dark:text-white">
                {MONTH_NAMES[viewMonth]} {viewYear}
              </h2>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={resetToJuly2026}
                className="px-3 py-1.5 rounded-full bg-slate-900/[0.06] hover:bg-slate-900/[0.12] border border-slate-900/12 text-slate-800 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] dark:border-white/12 text-[11px] font-mono-ledger dark:text-zinc-100 min-h-[36px] cursor-pointer"
              >
                Jul 2026
              </button>
              <button
                type="button"
                onClick={() => stepMonth(-1)}
                aria-label="Previous month"
                className="w-9 h-9 rounded-full bg-slate-900/[0.06] hover:bg-slate-900/[0.12] text-[#121318] dark:bg-white/[0.08] dark:hover:bg-white/[0.16] flex items-center justify-center dark:text-white cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => stepMonth(1)}
                aria-label="Next month"
                className="w-9 h-9 rounded-full bg-slate-900/[0.06] hover:bg-slate-900/[0.12] text-[#121318] dark:bg-white/[0.08] dark:hover:bg-white/[0.16] flex items-center justify-center dark:text-white cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono-ledger text-slate-600 dark:text-zinc-300 mb-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#2563EB] dark:bg-[#38BDF8]" />
              Brand Deal
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#9333EA] dark:bg-[#A855F7]" />
              Retainer
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#DB2777] dark:bg-[#FF4D94]" />
              Expense
            </span>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5 mb-1.5">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="text-center text-[10px] sm:text-[11px] font-mono-ledger text-slate-600 dark:text-zinc-300 py-1"
              >
                {day}
              </div>
            ))}
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5" role="grid" aria-label="Monthly cashflow calendar">
            {calendarCells.map((cell) => {
              const isSelected = selectedCell?.isoDate === cell.isoDate;
              const hasDeal = cell.events.some((e) => e.kind === 'deal');
              const hasRetainer = cell.events.some((e) => e.kind === 'retainer');
              const hasExpense = cell.events.some((e) => e.kind === 'expense');

              return (
                <button
                  key={cell.isoDate}
                  type="button"
                  onClick={() => setSelectedIso(cell.isoDate)}
                  aria-pressed={isSelected}
                  aria-label={`${cell.isoDate}, ${cell.events.length} scheduled items`}
                  className={`min-h-[52px] sm:min-h-[68px] rounded-[12px] p-1.5 sm:p-2 text-left flex flex-col justify-between border transition-colors cursor-pointer min-w-0 ${
                    isSelected
                      ? 'bg-gradient-to-br from-[#FF1E7A]/14 via-[#9333EA]/12 to-[#1D4ED8]/16 dark:from-[#FF1E7A]/22 dark:via-[#9333EA]/20 dark:to-[#1D4ED8]/28 border-[#9333EA]/65 dark:border-[#A855F7]/80'
                      : cell.inCurrentMonth
                        ? 'bg-white/75 hover:bg-white border-slate-900/10 dark:bg-[#0C0C12]/70 dark:hover:bg-white/[0.08] dark:border-white/[0.08]'
                        : 'bg-slate-900/[0.03] dark:bg-[#070709]/35 border-transparent opacity-45 hover:opacity-75'
                  }`}
                >
                  <span
                    className={`text-[11px] sm:text-xs font-mono-ledger leading-none ${
                      isSelected
                        ? 'text-[#121318] dark:text-white font-bold'
                        : 'text-slate-700 dark:text-zinc-200'
                    }`}
                  >
                    {cell.day}
                  </span>

                  {cell.events.length > 0 && (
                    <div className="space-y-1 w-full min-w-0">
                      <div className="flex items-center gap-1">
                        {hasDeal && (
                          <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#2563EB] dark:bg-[#38BDF8]" />
                        )}
                        {hasRetainer && (
                          <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#9333EA] dark:bg-[#A855F7]" />
                        )}
                        {hasExpense && (
                          <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#DB2777] dark:bg-[#FF4D94]" />
                        )}
                      </div>
                      <span
                        className={`hidden sm:block text-[10px] font-mono-ledger truncate leading-none ${
                          cell.netUSD >= 0
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {cell.netUSD >= 0 ? '+' : ''}
                        {formatMoney(cell.netUSD, state.currency, state.privacyMasked, 0)}
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected Day Schedule */}
        <aside className="jutes-glass rounded-[24px] p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2 border-b border-slate-900/10 dark:border-white/10 pb-3">
              <div>
                <div className="text-[11px] font-mono-ledger text-slate-600 dark:text-zinc-300 uppercase tracking-wider">
                  Selected Date
                </div>
                <h3 className="font-display text-base sm:text-lg font-bold text-[#121318] dark:text-white mt-0.5">
                  {selectedCell ? formatSelectedDateLabel(selectedCell.isoDate) : 'Choose a date'}
                </h3>
              </div>
              {selectedCell && selectedCell.events.length > 0 && (
                <span
                  className={`text-xs font-mono-ledger font-semibold px-2.5 py-1 rounded-full border ${
                    selectedCell.netUSD >= 0
                      ? 'bg-emerald-500/12 border-emerald-600/30 text-emerald-800 dark:bg-emerald-500/15 dark:border-emerald-400/35 dark:text-emerald-200'
                      : 'bg-rose-500/12 border-rose-600/30 text-rose-800 dark:bg-rose-500/15 dark:border-rose-400/35 dark:text-rose-200'
                  }`}
                >
                  {selectedCell.netUSD >= 0 ? '+' : ''}
                  {formatMoney(selectedCell.netUSD, state.currency, state.privacyMasked, 2)}
                </span>
              )}
            </div>

            {selectedCell && selectedCell.events.length > 0 ? (
              <div className="space-y-2.5">
                {selectedCell.events.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-[16px] p-3.5 bg-white/80 dark:bg-[#0A0A10]/80 border border-slate-900/10 dark:border-white/10 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            ev.kind === 'deal'
                              ? 'bg-[#2563EB] dark:bg-[#38BDF8]'
                              : ev.kind === 'retainer'
                                ? 'bg-[#9333EA] dark:bg-[#A855F7]'
                                : 'bg-[#DB2777] dark:bg-[#FF4D94]'
                          }`}
                        />
                        <span className="text-sm font-semibold text-[#121318] dark:text-white truncate">
                          {ev.title}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-zinc-300 mt-0.5 pl-4 truncate">{ev.subtitle}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-mono-ledger text-xs sm:text-sm font-semibold ${
                          ev.amountUSD >= 0
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {ev.amountUSD >= 0 ? '+' : ''}
                        {formatMoney(ev.amountUSD, state.currency, state.privacyMasked, 2)}
                      </span>
                      {ev.dealId && (
                        <button
                          type="button"
                          onClick={() => onOpenDealInStudio(ev.dealId!)}
                          aria-label={`Open ${ev.title} in Deal Studio`}
                          className="w-8 h-8 rounded-full bg-slate-900/[0.08] hover:bg-slate-900/[0.15] text-[#121318] dark:bg-white/10 dark:hover:bg-white/20 flex items-center justify-center dark:text-white cursor-pointer"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-[16px] p-5 bg-white/55 dark:bg-[#0A0A10]/50 border border-dashed border-slate-900/18 dark:border-white/14 text-center space-y-2.5">
                <p className="text-sm font-semibold text-[#121318] dark:text-white">Nothing scheduled here yet</p>
                <p className="text-xs text-slate-600 dark:text-zinc-300">
                  Log a studio expense or retainer billing date directly on{' '}
                  <span className="font-mono-ledger text-[#121318] dark:text-zinc-100">
                    {selectedCell?.isoDate || selectedIso}
                  </span>
                  .
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('expenses');
                    resetExpenseForm();
                    setExpDate(selectedCell?.isoDate || selectedIso);
                    setShowExpenseForm(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-slate-900/[0.08] hover:bg-slate-900/[0.14] text-[#121318] dark:bg-white/10 dark:hover:bg-white/20 text-xs font-semibold dark:text-white min-h-[38px] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Log Expense on Date</span>
                </button>
              </div>
            )}
          </div>

          <div className="text-[11px] text-slate-600 dark:text-zinc-300 border-t border-slate-900/10 dark:border-white/10 pt-3">
            Tip: Recording a retainer payout splits gross revenue using your live Tax ({state.taxPct}%) and Manager ({state.mgrPct}%) rules.
          </div>
        </aside>
      </div>

      {/* Operating Expenses & Recurring Retainers Tabs */}
      <section className="jutes-glass rounded-[24px] p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Expenses and Retainers"
            className="inline-flex p-1 rounded-full bg-slate-900/[0.06] border border-slate-900/12 dark:bg-[#070709]/80 dark:border-white/12"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'expenses'}
              onClick={() => setActiveTab('expenses')}
              className={`px-3 sm:px-4 py-2 rounded-full text-xs font-semibold min-h-[38px] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === 'expenses'
                  ? 'bg-[#121318] text-[#F8FAFC] dark:bg-white dark:text-[#070709]'
                  : 'text-slate-700 hover:text-[#121318] dark:text-zinc-200 dark:hover:text-white'
              }`}
            >
              <Receipt className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                <span className="hidden sm:inline">Operating </span>Expenses ({state.expenses.length})
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'retainers'}
              onClick={() => setActiveTab('retainers')}
              className={`px-3 sm:px-4 py-2 rounded-full text-xs font-semibold min-h-[38px] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === 'retainers'
                  ? 'bg-[#121318] text-[#F8FAFC] dark:bg-white dark:text-[#070709]'
                  : 'text-slate-700 hover:text-[#121318] dark:text-zinc-200 dark:hover:text-white'
              }`}
            >
              <Repeat className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                <span className="hidden sm:inline">Recurring </span>Retainers ({state.retainers.length})
              </span>
            </button>
          </div>

          {activeTab === 'expenses' ? (
            <button
              type="button"
              onClick={() => {
                if (showExpenseForm) {
                  setShowExpenseForm(false);
                  resetExpenseForm();
                } else {
                  resetExpenseForm();
                  setShowExpenseForm(true);
                }
              }}
              className="px-4 py-2 rounded-full bg-[#121318] text-[#F8FAFC] hover:bg-[#1E222D] dark:bg-white dark:text-[#070709] text-xs font-semibold dark:hover:bg-zinc-200 min-h-[40px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {showExpenseForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{showExpenseForm ? 'Close Form' : 'New Expense'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (showRetainerForm) {
                  setShowRetainerForm(false);
                  resetRetainerForm();
                } else {
                  resetRetainerForm();
                  setShowRetainerForm(true);
                }
              }}
              className="px-4 py-2 rounded-full bg-[#121318] text-[#F8FAFC] hover:bg-[#1E222D] dark:bg-white dark:text-[#070709] text-xs font-semibold dark:hover:bg-zinc-200 min-h-[40px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {showRetainerForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{showRetainerForm ? 'Close Form' : 'New Retainer'}</span>
            </button>
          )}
        </div>

        {/* Operating Expenses Panel */}
        {activeTab === 'expenses' && (
          <div className="space-y-4">
            {showExpenseForm && (
              <form
                onSubmit={handleExpenseSubmit}
                className="rounded-[18px] bg-white/80 dark:bg-[#09090F]/85 border border-slate-900/12 dark:border-white/14 p-4 sm:p-5 space-y-4"
              >
                <div className="text-sm font-display font-bold text-[#121318] dark:text-white">
                  {editingExpenseId ? 'Edit Operating Expense' : 'Log Operating Expense'}
                </div>

                {expError && (
                  <p role="alert" className="text-xs text-rose-700 bg-rose-500/10 border border-rose-500/30 dark:text-rose-300 dark:bg-rose-500/12 dark:border-rose-400/35 rounded-xl px-3 py-2">
                    {expError}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label htmlFor="exp-vendor" className="block text-xs text-slate-700 dark:text-zinc-200 mb-1">
                      Vendor / Description
                    </label>
                    <input
                      id="exp-vendor"
                      type="text"
                      value={expVendor}
                      onChange={(e) => setExpVendor(e.target.value)}
                      placeholder="e.g. Epidemic Sound"
                      className="w-full rounded-[12px] bg-white dark:bg-[#12121A] border border-slate-900/15 dark:border-white/15 px-3 py-2.5 text-sm text-[#121318] dark:text-white outline-none focus:border-blue-600 dark:focus:border-[#80BAFF]"
                    />
                  </div>

                  <div>
                    <label htmlFor="exp-category" className="block text-xs text-slate-700 dark:text-zinc-200 mb-1">
                      Category
                    </label>
                    <div className="relative">
                      <select
                        id="exp-category"
                        value={expCategory}
                        onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)}
                        className="w-full appearance-none rounded-[12px] bg-white dark:bg-[#12121A] border border-slate-900/15 dark:border-white/15 pl-3 pr-9 py-2.5 text-sm text-[#121318] dark:text-white outline-none focus:border-blue-600 dark:focus:border-[#80BAFF] cursor-pointer"
                      >
                        {EXPENSE_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="w-4 h-4 text-slate-500 dark:text-zinc-300 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                        aria-hidden="true"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="exp-amount" className="block text-xs text-slate-700 dark:text-zinc-200 mb-1">
                      Amount (USD)
                    </label>
                    <input
                      id="exp-amount"
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={expAmount}
                      onChange={(e) => setExpAmount(e.target.value)}
                      placeholder="120.00"
                      className="w-full rounded-[12px] bg-white dark:bg-[#12121A] border border-slate-900/15 dark:border-white/15 px-3 py-2.5 text-sm text-[#121318] dark:text-white font-mono-ledger outline-none focus:border-blue-600 dark:focus:border-[#80BAFF]"
                    />
                  </div>

                  <div>
                    <label htmlFor="exp-date" className="block text-xs text-slate-700 dark:text-zinc-200 mb-1">
                      Date
                    </label>
                    <input
                      id="exp-date"
                      type="date"
                      value={expDate}
                      onChange={(e) => setExpDate(e.target.value)}
                      className="w-full rounded-[12px] bg-white dark:bg-[#12121A] border border-slate-900/15 dark:border-white/15 px-3 py-2.5 text-sm text-[#121318] dark:text-white font-mono-ledger outline-none focus:border-blue-600 dark:focus:border-[#80BAFF] [color-scheme:light] dark:[color-scheme:dark]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="exp-notes" className="block text-xs text-slate-700 dark:text-zinc-200 mb-1">
                    Notes (optional)
                  </label>
                  <input
                    id="exp-notes"
                    type="text"
                    value={expNotes}
                    onChange={(e) => setExpNotes(e.target.value)}
                    placeholder="Campaign shoot, software renewal, or contractor brief"
                    className="w-full rounded-[12px] bg-white dark:bg-[#12121A] border border-slate-900/15 dark:border-white/15 px-3 py-2.5 text-sm text-[#121318] dark:text-white outline-none focus:border-blue-600 dark:focus:border-[#80BAFF]"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700 dark:text-zinc-200">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={expDeductible}
                        onChange={(e) => setExpDeductible(e.target.checked)}
                        className="w-4 h-4 accent-[#10B981]"
                      />
                      <span>Tax deductible</span>
                    </label>

                    {!editingExpenseId && (
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={expLogToLedger}
                          onChange={(e) => setExpLogToLedger(e.target.checked)}
                          className="w-4 h-4 accent-[#FF1E7A]"
                        />
                        <span>Log debit to Ledger</span>
                      </label>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowExpenseForm(false);
                        resetExpenseForm();
                      }}
                      className="px-4 py-2 rounded-full bg-slate-900/[0.08] hover:bg-slate-900/[0.14] text-slate-800 dark:bg-white/10 dark:hover:bg-white/20 text-xs font-semibold dark:text-zinc-100 min-h-[40px] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="jutes-cta-gradient px-5 py-2 rounded-full text-xs font-semibold text-white min-h-[40px] cursor-pointer"
                    >
                      {editingExpenseId ? 'Save Expense' : 'Add Expense'}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {state.expenses.length === 0 ? (
              <div className="rounded-[18px] border border-dashed border-slate-900/18 dark:border-white/14 p-8 text-center space-y-2">
                <p className="text-sm font-semibold text-[#121318] dark:text-white">No operating expenses logged yet</p>
                <p className="text-xs text-slate-600 dark:text-zinc-300">
                  Track gear rentals, editing contractors, and software to see deductible totals before tax season.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {state.expenses.map((exp) => (
                  <div
                    key={exp.id}
                    className="rounded-[16px] bg-white/75 dark:bg-[#0B0B11]/80 border border-slate-900/10 dark:border-white/10 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[#121318] dark:text-white">{exp.vendor}</span>
                        <span className="text-[11px] font-mono-ledger px-2 py-0.5 rounded-full bg-slate-900/[0.06] text-slate-700 border border-slate-900/10 dark:bg-white/[0.08] dark:text-zinc-200 dark:border-white/12">
                          {exp.category}
                        </span>
                        {exp.deductible && (
                          <span className="text-[11px] font-mono-ledger px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-800 border border-emerald-600/25 dark:bg-emerald-500/15 dark:text-emerald-200 dark:border-emerald-400/30">
                            Deductible
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-zinc-300 mt-1 truncate">
                        {exp.expenseDate}
                        {exp.notes ? ` · ${exp.notes}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                      <span className="dot-numeral text-base text-pink-700 dark:text-[#FF7EB3]">
                        −{formatMoney(exp.amountUSD, state.currency, state.privacyMasked, 2)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEditExpense(exp)}
                          aria-label={`Edit ${exp.vendor}`}
                          className="w-9 h-9 rounded-full bg-slate-900/[0.06] hover:bg-slate-900/[0.12] text-slate-700 hover:text-[#121318] dark:bg-white/[0.08] dark:hover:bg-white/[0.16] flex items-center justify-center dark:text-zinc-200 dark:hover:text-white cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {confirmDeleteExpId === exp.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteExpense(exp.id);
                                setConfirmDeleteExpId(null);
                              }}
                              className="px-2.5 py-1.5 rounded-full bg-rose-600 hover:bg-rose-500 text-[11px] font-semibold text-white min-h-[34px] cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteExpId(null)}
                              className="px-2 py-1.5 rounded-full bg-slate-900/[0.08] text-slate-800 dark:bg-white/10 text-[11px] dark:text-zinc-200 min-h-[34px] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteExpId(exp.id)}
                            aria-label={`Delete ${exp.vendor}`}
                            className="w-9 h-9 rounded-full bg-slate-900/[0.06] hover:bg-rose-500/15 text-slate-700 hover:text-rose-700 dark:bg-white/[0.08] dark:hover:bg-rose-500/20 flex items-center justify-center dark:text-zinc-200 dark:hover:text-rose-200 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Recurring Retainers Panel */}
        {activeTab === 'retainers' && (
          <div className="space-y-4">
            {showRetainerForm && (
              <form
                onSubmit={handleRetainerSubmit}
                className="rounded-[18px] bg-white/80 dark:bg-[#09090F]/85 border border-slate-900/12 dark:border-white/14 p-4 sm:p-5 space-y-4"
              >
                <div className="text-sm font-display font-bold text-[#121318] dark:text-white">
                  {editingRetainerId ? 'Edit Recurring Retainer' : 'Add Recurring Retainer'}
                </div>

                {retError && (
                  <p role="alert" className="text-xs text-rose-700 bg-rose-500/10 border border-rose-500/30 dark:text-rose-300 dark:bg-rose-500/12 dark:border-rose-400/35 rounded-xl px-3 py-2">
                    {retError}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="ret-brand" className="block text-xs text-slate-700 dark:text-zinc-200 mb-1">
                      Brand Sponsor
                    </label>
                    <input
                      id="ret-brand"
                      type="text"
                      value={retBrand}
                      onChange={(e) => setRetBrand(e.target.value)}
                      placeholder="e.g. Figma"
                      className="w-full rounded-[12px] bg-white dark:bg-[#12121A] border border-slate-900/15 dark:border-white/15 px-3 py-2.5 text-sm text-[#121318] dark:text-white outline-none focus:border-blue-600 dark:focus:border-[#80BAFF]"
                    />
                  </div>

                  <div>
                    <label htmlFor="ret-title" className="block text-xs text-slate-700 dark:text-zinc-200 mb-1">
                      Deliverable Title
                    </label>
                    <input
                      id="ret-title"
                      type="text"
                      value={retTitle}
                      onChange={(e) => setRetTitle(e.target.value)}
                      placeholder="Monthly Product Spotlight"
                      className="w-full rounded-[12px] bg-white dark:bg-[#12121A] border border-slate-900/15 dark:border-white/15 px-3 py-2.5 text-sm text-[#121318] dark:text-white outline-none focus:border-blue-600 dark:focus:border-[#80BAFF]"
                    />
                  </div>

                  <div>
                    <label htmlFor="ret-amount" className="block text-xs text-slate-700 dark:text-zinc-200 mb-1">
                      Amount per Cycle (USD)
                    </label>
                    <input
                      id="ret-amount"
                      type="number"
                      step="0.01"
                      min="50"
                      value={retAmount}
                      onChange={(e) => setRetAmount(e.target.value)}
                      placeholder="2500"
                      className="w-full rounded-[12px] bg-white dark:bg-[#12121A] border border-slate-900/15 dark:border-white/15 px-3 py-2.5 text-sm text-[#121318] dark:text-white font-mono-ledger outline-none focus:border-blue-600 dark:focus:border-[#80BAFF]"
                    />
                  </div>

                  <div>
                    <label htmlFor="ret-cadence" className="block text-xs text-slate-700 dark:text-zinc-200 mb-1">
                      Cadence
                    </label>
                    <div className="relative">
                      <select
                        id="ret-cadence"
                        value={retCadence}
                        onChange={(e) => setRetCadence(e.target.value as RetainerCadence)}
                        className="w-full appearance-none rounded-[12px] bg-white dark:bg-[#12121A] border border-slate-900/15 dark:border-white/15 pl-3 pr-9 py-2.5 text-sm text-[#121318] dark:text-white outline-none focus:border-blue-600 dark:focus:border-[#80BAFF] cursor-pointer"
                      >
                        <option value="monthly">Monthly</option>
                        <option value="quarterly">Quarterly</option>
                      </select>
                      <ChevronDown
                        className="w-4 h-4 text-slate-500 dark:text-zinc-300 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                        aria-hidden="true"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="ret-channel" className="block text-xs text-slate-700 dark:text-zinc-200 mb-1">
                      Channel
                    </label>
                    <div className="relative">
                      <select
                        id="ret-channel"
                        value={retChannel}
                        onChange={(e) => setRetChannel(e.target.value as ChannelName)}
                        className="w-full appearance-none rounded-[12px] bg-white dark:bg-[#12121A] border border-slate-900/15 dark:border-white/15 pl-3 pr-9 py-2.5 text-sm text-[#121318] dark:text-white outline-none focus:border-blue-600 dark:focus:border-[#80BAFF] cursor-pointer"
                      >
                        {CHANNELS.map((ch) => (
                          <option key={ch} value={ch}>
                            {ch}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="w-4 h-4 text-slate-500 dark:text-zinc-300 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                        aria-hidden="true"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="ret-date" className="block text-xs text-slate-700 dark:text-zinc-200 mb-1">
                      Next Billing Date
                    </label>
                    <input
                      id="ret-date"
                      type="date"
                      value={retDate}
                      onChange={(e) => setRetDate(e.target.value)}
                      className="w-full rounded-[12px] bg-white dark:bg-[#12121A] border border-slate-900/15 dark:border-white/15 px-3 py-2.5 text-sm text-[#121318] dark:text-white font-mono-ledger outline-none focus:border-blue-600 dark:focus:border-[#80BAFF] [color-scheme:light] dark:[color-scheme:dark]"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowRetainerForm(false);
                      resetRetainerForm();
                    }}
                    className="px-4 py-2 rounded-full bg-slate-900/[0.08] hover:bg-slate-900/[0.14] text-slate-800 dark:bg-white/10 dark:hover:bg-white/20 text-xs font-semibold dark:text-zinc-100 min-h-[40px] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="jutes-cta-gradient px-5 py-2 rounded-full text-xs font-semibold text-white min-h-[40px] cursor-pointer"
                  >
                    {editingRetainerId ? 'Save Retainer' : 'Add Retainer'}
                  </button>
                </div>
              </form>
            )}

            {state.retainers.length === 0 ? (
              <div className="rounded-[18px] border border-dashed border-slate-900/18 dark:border-white/14 p-8 text-center space-y-2">
                <p className="text-sm font-semibold text-[#121318] dark:text-white">No recurring retainers yet</p>
                <p className="text-xs text-slate-600 dark:text-zinc-300">
                  Add monthly or quarterly ambassador agreements to forecast baseline revenue and log split payouts in one click.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {state.retainers.map((ret) => {
                  const active = ret.status === 'active';
                  return (
                    <div
                      key={ret.id}
                      className="rounded-[16px] bg-white/75 dark:bg-[#0B0B11]/80 border border-slate-900/10 dark:border-white/10 px-4 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#121318] dark:text-white">{ret.brand}</span>
                          <span className="text-[11px] font-mono-ledger px-2 py-0.5 rounded-full bg-slate-900/[0.06] text-slate-700 border border-slate-900/10 dark:bg-white/[0.08] dark:text-zinc-200 dark:border-white/12">
                            {ret.cadence} · {ret.channel}
                          </span>
                          <span
                            className={`text-[11px] font-mono-ledger px-2 py-0.5 rounded-full border ${
                              active
                                ? 'bg-purple-500/12 text-purple-800 border-purple-600/25 dark:bg-purple-500/20 dark:text-purple-200 dark:border-purple-400/35'
                                : 'bg-slate-500/10 text-slate-700 border-slate-900/15 dark:bg-zinc-500/15 dark:text-zinc-300 dark:border-white/15'
                            }`}
                          >
                            {active ? 'Active' : 'Paused'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-zinc-300 mt-1 truncate">
                          {ret.title} · Next bill:{' '}
                          <span className="font-mono-ledger text-[#121318] dark:text-zinc-100">
                            {ret.nextBillingDate}
                          </span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between md:justify-end gap-2 shrink-0">
                        <span className="dot-numeral text-base text-blue-700 dark:text-[#80BAFF] mr-1">
                          {formatMoney(ret.amountUSD, state.currency, state.privacyMasked, 0)}
                        </span>

                        {active && (
                          <button
                            type="button"
                            onClick={() => onRecordRetainerPayout(ret.id)}
                            className="px-3.5 py-2 rounded-full bg-[#121318] text-[#F8FAFC] hover:bg-[#1E222D] dark:bg-white dark:text-[#070709] text-xs font-semibold dark:hover:bg-zinc-200 min-h-[36px] cursor-pointer whitespace-nowrap"
                          >
                            Record Payout
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onToggleRetainerStatus(ret.id)}
                          aria-label={active ? `Pause ${ret.brand}` : `Resume ${ret.brand}`}
                          title={active ? 'Pause retainer' : 'Resume retainer'}
                          className="w-9 h-9 rounded-full bg-slate-900/[0.06] hover:bg-slate-900/[0.12] text-slate-700 hover:text-[#121318] dark:bg-white/[0.08] dark:hover:bg-white/[0.16] flex items-center justify-center dark:text-zinc-200 dark:hover:text-white cursor-pointer"
                        >
                          {active ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        </button>

                        <button
                          type="button"
                          onClick={() => startEditRetainer(ret)}
                          aria-label={`Edit ${ret.brand}`}
                          className="w-9 h-9 rounded-full bg-slate-900/[0.06] hover:bg-slate-900/[0.12] text-slate-700 hover:text-[#121318] dark:bg-white/[0.08] dark:hover:bg-white/[0.16] flex items-center justify-center dark:text-zinc-200 dark:hover:text-white cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>

                        {confirmDeleteRetId === ret.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteRetainer(ret.id);
                                setConfirmDeleteRetId(null);
                              }}
                              className="px-2.5 py-1.5 rounded-full bg-rose-600 hover:bg-rose-500 text-[11px] font-semibold text-white min-h-[34px] cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteRetId(null)}
                              className="px-2 py-1.5 rounded-full bg-slate-900/[0.08] text-slate-800 dark:bg-white/10 text-[11px] dark:text-zinc-200 min-h-[34px] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteRetId(ret.id)}
                            aria-label={`Delete ${ret.brand}`}
                            className="w-9 h-9 rounded-full bg-slate-900/[0.06] hover:bg-rose-500/15 text-slate-700 hover:text-rose-700 dark:bg-white/[0.08] dark:hover:bg-rose-500/20 flex items-center justify-center dark:text-zinc-200 dark:hover:text-rose-200 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
