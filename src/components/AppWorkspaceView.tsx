import { useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  Briefcase,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  LayoutGrid,
  Plus,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  BrandDeal,
  ChannelName,
  JutesState,
  TIMEFRAMES,
  TimeWindow,
} from '../types/jutes';
import {
  ComputedMetrics,
  buildDotMatrix,
  formatDayMonth,
  formatMoney,
  formatShortK,
  splitMoneyParts,
} from '../utils/ledger';
import { HoverGlowCard } from './HoverGlowCard';
import { PlatformGlyph, SponsorEmblem } from './BrandIcons';

interface AppWorkspaceViewProps {
  state: JutesState;
  metrics: ComputedMetrics;
  onSetTimeframe: (tf: TimeWindow) => void;
  onSetLedgerType: (type: 'income' | 'expenses') => void;
  onTogglePrivacy: () => void;
  onOpenTransfer: () => void;
  onOpenNewDeal: () => void;
  onOpenTaxVault: () => void;
  onOpenPlatforms: () => void;
  onInspectDeal: (dealId: string) => void;
  onOpenChannelAttribution: (channel: ChannelName) => void;
  onSwitchView: (view: JutesState['view']) => void;
  onExportJson: () => void;
  onResetDemoData: () => void;
}

export function AppWorkspaceView({
  state,
  metrics,
  onSetTimeframe,
  onSetLedgerType,
  onTogglePrivacy,
  onOpenTransfer,
  onOpenNewDeal,
  onOpenTaxVault,
  onOpenPlatforms,
  onInspectDeal,
  onOpenChannelAttribution,
  onSwitchView,
  onExportJson,
  onResetDemoData,
}: AppWorkspaceViewProps) {
  const [toastDismissed, setToastDismissed] = useState(false);
  const [upcomingIdx, setUpcomingIdx] = useState(0);
  const [selectedDot, setSelectedDot] = useState<number | null>(null);
  const [hoveredDotCaption, setHoveredDotCaption] = useState<string | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);

  const stepTimeframe = (dir: number) => {
    const idx = TIMEFRAMES.indexOf(state.timeframe);
    onSetTimeframe(TIMEFRAMES[(idx + dir + TIMEFRAMES.length) % TIMEFRAMES.length]);
    setSelectedDot(null);
    setHoveredDotCaption(null);
  };

  const upcomingPool: BrandDeal[] =
    metrics.upcomingDeals.length > 0 ? metrics.upcomingDeals : state.deals;
  const safeUpcomingIdx = upcomingPool.length > 0 ? upcomingIdx % upcomingPool.length : 0;
  const activeUpcoming = upcomingPool[safeUpcomingIdx];
  const dueDate = formatDayMonth(activeUpcoming?.payoutDate || '2026-07-02');
  const netFactor = Math.max(0, (100 - state.taxPct - state.mgrPct) / 100);

  const baseDots =
    state.ledgerType === 'income' ? metrics.win.dotsIncome : metrics.win.dotsExpenses;
  const dotCells = buildDotMatrix(baseDots, state.deals);

  const balanceParts = splitMoneyParts(
    metrics.activeBalanceUSD,
    state.currency,
    state.privacyMasked,
    2,
  );
  const netTakeHomeStr = formatMoney(metrics.netUSD, state.currency, state.privacyMasked, 2);

  const connectedPlatforms = state.platforms.filter((p) => p.connected);

  const buildDotCaption = (index: number, linkedDeal?: BrandDeal) => {
    if (linkedDeal) {
      return `Slot ${index + 1} · ${linkedDeal.brand} (${linkedDeal.stage}) · ${formatMoney(linkedDeal.amountUSD, state.currency, state.privacyMasked, 0)}`;
    }
    return `Slot ${index + 1} · ${state.timeframe} · ${formatMoney(metrics.activeBalanceUSD / 20, state.currency, state.privacyMasked, 0)} ${state.ledgerType}`;
  };

  const selectedCell = selectedDot !== null ? dotCells[selectedDot] : null;
  const matrixCaption =
    hoveredDotCaption ||
    (selectedCell
      ? buildDotCaption(selectedCell.index, selectedCell.linkedDeal)
      : 'Select or hover any LED node to inspect daily cashflow');

  return (
    <main className="max-w-[1260px] mx-auto px-3 sm:px-6 pt-3 pb-16">
      <div className="foldable-shell rounded-[28px] sm:rounded-[36px] p-3 sm:p-5 relative">
        <div className="foldable-hinge hidden lg:block" aria-hidden="true" />

        {/* Dual-Pane Grid + Slim Foldable Utility Rail on Desktop */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_52px] gap-4 lg:gap-6 relative items-stretch">
          {/* LEFT PANE */}
          <div className="flex flex-col gap-4 min-w-0">
            <HoverGlowCard className="louver-banner rounded-[24px] h-[260px] sm:h-[296px] p-4 sm:p-5 flex flex-col justify-between border border-slate-900/12 dark:border-white/10">
              <div className="relative z-20 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 bg-black/72 backdrop-blur-md border border-white/15 rounded-full px-3 py-1.5 text-xs font-mono-ledger text-white/95">
                  <img
                    src="/assets/aistudio/Jutes_icon_c77e3998.jpeg"
                    alt="Jutes emblem"
                    className="w-4 h-4 rounded-[5px] object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <span>Studio Vault</span>
                </span>

                {toastDismissed && (
                  <button
                    type="button"
                    onClick={() => setToastDismissed(false)}
                    className="px-3 py-1.5 rounded-full bg-black/75 hover:bg-black text-xs font-medium text-white border border-white/15 min-h-[38px] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Show Forecast
                  </button>
                )}
              </div>

              {!toastDismissed && (
                <div
                  role="region"
                  aria-label="Weekly payout forecast"
                  className="relative z-20 self-end sm:mr-2 mb-6 jutes-glass rounded-[18px] px-4 py-3.5 max-w-[260px] w-full"
                >
                  <button
                    type="button"
                    onClick={() => setToastDismissed(true)}
                    aria-label="Dismiss weekly forecast alert"
                    className="absolute top-2.5 right-2.5 text-slate-500 hover:text-slate-900 dark:text-white/60 dark:hover:text-white p-1.5 rounded-full hover:bg-slate-900/[0.06] dark:hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                  <div className="flex items-baseline gap-2 pr-6">
                    <span
                      data-testid="forecast-toast-amount"
                      className="dot-numeral text-2xl sm:text-[26px] text-slate-900 dark:text-white leading-none"
                    >
                      {formatShortK(metrics.forecastTotalUSD, state.currency, state.privacyMasked)}
                    </span>
                    <span className="text-xs font-mono-ledger font-semibold text-emerald-700 dark:text-emerald-300">
                      {metrics.win.toastDelta}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-zinc-200 mt-1.5 font-medium">
                    {metrics.win.toastText}
                  </p>
                </div>
              )}
            </HoverGlowCard>

            {/* Overlapping Frosted Bank Account •••• 2644 Card */}
            <HoverGlowCard className="jutes-glass rounded-[22px] p-3.5 sm:px-5 sm:py-4 -mt-9 mx-1 sm:mx-3 relative z-20 flex items-center justify-between gap-2.5 sm:gap-3">
              <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
                <div
                  className="w-[54px] h-[38px] sm:w-[74px] sm:h-[48px] rounded-[10px] sm:rounded-[12px] shrink-0 border border-slate-900/15 dark:border-white/20 p-1.5 sm:p-2 flex flex-col justify-between shadow-sm"
                  style={{ background: 'linear-gradient(135deg, #27332A 0%, #101512 100%)' }}
                  aria-hidden="true"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[7px] sm:text-[8px] font-mono-ledger text-white/80 tracking-wider">
                      JUTES
                    </span>
                    <span className="w-2.5 h-1.5 sm:w-3 sm:h-2 rounded-[2px] bg-amber-200/80" />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="dot-numeral text-[8px] sm:text-[9px] text-white leading-none">
                      2644
                    </span>
                    <span className="flex -space-x-1">
                      <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-rose-500/90" />
                      <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-amber-400/90" />
                    </span>
                  </div>
                </div>

                <div className="min-w-0">
                  <h2 className="font-display text-sm sm:text-base font-semibold text-slate-900 dark:text-white whitespace-nowrap truncate">
                    Bank Account{' '}
                    <span className="font-mono-ledger text-slate-600 dark:text-zinc-200">
                      •••• 2644
                    </span>
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-zinc-300 mt-0.5 whitespace-nowrap truncate">
                    Net:{' '}
                    <span
                      data-testid="workspace-net-takehome"
                      className="dot-numeral text-emerald-700 dark:text-emerald-300 font-semibold"
                    >
                      {netTakeHomeStr}
                    </span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenTransfer}
                aria-label="Open instant transfer from Bank Account 2644"
                className="w-11 h-11 sm:w-auto sm:px-3.5 sm:py-2.5 rounded-full bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-[#070709] dark:hover:bg-zinc-200 font-semibold text-xs transition-all active:scale-[0.97] shrink-0 min-h-[44px] flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <ArrowLeftRight className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                <span className="hidden sm:inline">Transfer</span>
              </button>
            </HoverGlowCard>

            {/* Authenticated Platform Card */}
            <HoverGlowCard className="jutes-glass rounded-[24px] p-5 flex-1 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-3 relative z-20 gap-3">
                <div className="min-w-0">
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    Authenticated platform
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-zinc-400 mt-0.5">
                    Select a channel to view campaign attribution
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenPlatforms}
                  aria-label="Manage connected social platforms"
                  className="w-11 h-11 rounded-full bg-slate-900/[0.06] hover:bg-slate-900/[0.12] border border-slate-900/10 dark:bg-white/10 dark:hover:bg-white/20 dark:border-white/10 flex items-center justify-center text-slate-900 dark:text-white transition-all active:scale-95 shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2 relative z-20">
                {connectedPlatforms.map((platform) => {
                  const attributedUSD = state.deals
                    .filter((d) => d.channel === platform.name)
                    .reduce((sum, d) => sum + Number(d.amountUSD || 0), 0);
                  return (
                    <button
                      key={platform.name}
                      type="button"
                      onClick={() => onOpenChannelAttribution(platform.name)}
                      className="w-full flex items-center justify-between p-2.5 rounded-[16px] bg-slate-900/[0.03] hover:bg-slate-900/[0.07] border border-slate-900/[0.07] dark:bg-white/[0.04] dark:hover:bg-white/[0.09] dark:border-white/[0.06] transition-colors text-left min-h-[56px] cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PlatformGlyph channel={platform.name} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs sm:text-sm">
                            <span className="font-semibold text-slate-900 dark:text-white truncate">
                              {platform.name}
                            </span>
                            <span className="text-slate-400 dark:text-zinc-500" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-mono-ledger text-xs text-emerald-700 dark:text-emerald-300 font-semibold whitespace-nowrap">
                              {formatMoney(attributedUSD, state.currency, state.privacyMasked, 0)}
                            </span>
                          </div>
                          <span className="text-xs text-slate-600 dark:text-zinc-400 block truncate">
                            {platform.followers}
                          </span>
                        </div>
                      </div>
                      <span className="dot-numeral text-sm text-slate-900 dark:text-zinc-100 shrink-0 pl-2">
                        {platform.delta}
                      </span>
                    </button>
                  );
                })}
              </div>
            </HoverGlowCard>
          </div>

          {/* RIGHT PANE — Focal Gradient Cards stay luminous with crisp white text in BOTH themes */}
          <div className="flex flex-col gap-4 min-w-0">
            <HoverGlowCard className="card-balance rounded-[26px] p-5 sm:p-6 flex flex-col justify-between min-h-[300px] overflow-hidden">
              <div className="relative z-20">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-base font-semibold text-white">Total Balance</h2>
                  <button
                    type="button"
                    onClick={onOpenTaxVault}
                    className="text-[11px] font-mono-ledger px-2.5 py-1 rounded-full bg-black/25 hover:bg-black/40 text-white/95 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Tax {state.taxPct}% / Mgr {state.mgrPct}%
                  </button>
                </div>

                <div className="flex items-start justify-between mt-3">
                  <div className="flex items-baseline gap-2">
                    <span
                      data-testid="workspace-tx-count"
                      className="dot-numeral text-3xl sm:text-4xl text-white leading-none"
                    >
                      {metrics.txCount}
                    </span>
                    <span className="text-xs text-white/85 font-medium">transactions</span>
                  </div>

                  <div className="flex flex-col gap-1.5 text-xs" role="group" aria-label="Ledger flow type">
                    <button
                      type="button"
                      onClick={() => onSetLedgerType('income')}
                      aria-pressed={state.ledgerType === 'income'}
                      className={`flex items-center gap-2 transition-colors cursor-pointer ${
                        state.ledgerType === 'income'
                          ? 'text-white font-semibold'
                          : 'text-white/70 hover:text-white font-medium'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          state.ledgerType === 'income'
                            ? 'bg-white'
                            : 'border border-white/70 bg-transparent'
                        }`}
                        aria-hidden="true"
                      />
                      <span>Income</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetLedgerType('expenses')}
                      aria-pressed={state.ledgerType === 'expenses'}
                      className={`flex items-center gap-2 transition-colors cursor-pointer ${
                        state.ledgerType === 'expenses'
                          ? 'text-white font-semibold'
                          : 'text-white/70 hover:text-white font-medium'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          state.ledgerType === 'expenses'
                            ? 'bg-white'
                            : 'border border-white/70 bg-transparent'
                        }`}
                        aria-hidden="true"
                      />
                      <span>Expenses</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Interactive 4x8 Dot-Matrix Activity Visualizer */}
              <div className="my-4 flex flex-col items-center relative z-20">
                <div
                  data-testid="dot-matrix-grid"
                  className="grid grid-cols-8 gap-x-4 sm:gap-x-5 gap-y-3 py-1"
                  role="group"
                  aria-label="4 by 8 cashflow activity dot matrix"
                >
                  {dotCells.map((cell) => {
                    const statusCls =
                      cell.kind === 'settled'
                        ? 'led-on'
                        : cell.kind === 'pending'
                        ? 'led-deal'
                        : 'led-off';
                    const selCls = selectedDot === cell.index ? 'led-selected' : '';
                    return (
                      <button
                        key={cell.index}
                        type="button"
                        onClick={() =>
                          setSelectedDot((prev) => (prev === cell.index ? null : cell.index))
                        }
                        onMouseEnter={() =>
                          setHoveredDotCaption(buildDotCaption(cell.index, cell.linkedDeal))
                        }
                        onMouseLeave={() => setHoveredDotCaption(null)}
                        aria-label={buildDotCaption(cell.index, cell.linkedDeal)}
                        className={`led-node ${statusCls} ${selCls} cursor-pointer focus-visible:outline-2 focus-visible:outline-yellow-300`}
                      />
                    );
                  })}
                </div>
                <p className="text-[11px] text-white/90 min-h-[18px] mt-2 font-medium text-center truncate max-w-full">
                  {matrixCaption}
                </p>
              </div>

              <div className="flex items-end justify-between gap-2 pt-1 relative z-20">
                <div
                  data-testid="workspace-total-balance"
                  className="dot-numeral text-[28px] sm:text-[36px] text-white leading-none truncate"
                >
                  <span>
                    {balanceParts.symbol}
                    {balanceParts.whole}
                  </span>
                  {balanceParts.frac && (
                    <span className="text-[0.62em] text-white/75">{balanceParts.frac}</span>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => stepTimeframe(-1)}
                    aria-label="Previous time window"
                    className="w-10 h-10 rounded-full hover:bg-white/15 flex items-center justify-center text-white transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepTimeframe(1)}
                    aria-label="Next time window"
                    className="w-10 h-10 rounded-full hover:bg-white/15 flex items-center justify-center text-white transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </HoverGlowCard>

            {/* Electric Cobalt Upcoming Payments Card */}
            <HoverGlowCard className="card-upcoming rounded-[26px] p-5 sm:p-6 flex flex-col justify-between min-h-[268px] flex-1 overflow-hidden">
              <div
                className="pointer-events-none absolute -bottom-24 left-1/2 -translate-x-1/2 w-[260px] h-[260px] rounded-full border border-dashed border-white/20"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute -bottom-12 left-1/2 -translate-x-1/2 w-[150px] h-[150px] rounded-full border border-white/12"
                aria-hidden="true"
              />

              <div className="relative z-20 flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-base font-semibold text-white">
                    Upcoming Payments
                  </h2>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setUpcomingIdx(
                          (prev) => (prev - 1 + upcomingPool.length) % Math.max(1, upcomingPool.length),
                        )
                      }
                      aria-label="Previous upcoming deal"
                      className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-[11px] font-mono-ledger px-2 text-white/90 whitespace-nowrap">
                      {safeUpcomingIdx + 1} / {upcomingPool.length}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setUpcomingIdx((prev) => (prev + 1) % Math.max(1, upcomingPool.length))
                      }
                      aria-label="Next upcoming deal"
                      className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {activeUpcoming && (
                  <div className="flex items-start justify-between my-auto py-4 gap-3">
                    <div className="min-w-0">
                      <div
                        data-testid="upcoming-deal-amount"
                        className="dot-numeral text-[32px] sm:text-[40px] text-white leading-none"
                      >
                        {formatMoney(activeUpcoming.amountUSD, state.currency, state.privacyMasked, 0)}
                      </div>
                      <p className="text-xs sm:text-sm text-white/90 mt-2.5 font-medium truncate">
                        {activeUpcoming.brand} · {activeUpcoming.terms} ({activeUpcoming.stage})
                      </p>
                      <p className="text-xs font-mono-ledger text-emerald-200 mt-1">
                        Net after splits:{' '}
                        {formatMoney(
                          activeUpcoming.amountUSD * netFactor,
                          state.currency,
                          state.privacyMasked,
                          2,
                        )}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="dot-numeral text-[32px] sm:text-[40px] text-white leading-none">
                        {dueDate.day}
                      </div>
                      <p className="text-xs sm:text-sm text-white/90 mt-2.5 font-medium">
                        {dueDate.month}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {activeUpcoming && (
                <div className="relative z-20 pt-4 flex items-center justify-between gap-2 border-t border-white/15 mt-5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <SponsorEmblem brand={activeUpcoming.brand} />
                    <span className="text-xs font-mono-ledger text-white/85 truncate">
                      {activeUpcoming.channel}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectDeal(activeUpcoming.id)}
                    className="px-4 py-2 rounded-full bg-white text-[#070709] font-semibold text-xs hover:bg-zinc-200 transition-all active:scale-[0.97] min-h-[40px] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Inspect in Studio
                  </button>
                </div>
              )}
            </HoverGlowCard>
          </div>

          {/* Desktop Slim Foldable Utility Rail */}
          <aside
            aria-label="Quick workspace tools"
            className="hidden lg:flex flex-col items-center justify-between py-3 px-1.5 rounded-[24px] bg-white/75 dark:bg-[#101014]/90 border border-slate-900/10 dark:border-white/[0.08]"
          >
            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={onOpenTaxVault}
                aria-label="Configure tax and commission splits"
                title="Tax & Split Vault"
                className="w-10 h-10 rounded-full bg-slate-900/[0.06] hover:bg-slate-900/[0.12] dark:bg-white/10 dark:hover:bg-white/20 text-slate-800 dark:text-white flex items-center justify-center transition-all active:scale-95 cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onTogglePrivacy}
                aria-label={state.privacyMasked ? 'Show monetary values' : 'Mask monetary values'}
                title={state.privacyMasked ? 'Show figures' : 'Privacy mask'}
                className="w-10 h-10 rounded-full bg-slate-900/[0.06] hover:bg-slate-900/[0.12] dark:bg-white/10 dark:hover:bg-white/20 text-slate-800 dark:text-white flex items-center justify-center transition-all active:scale-95 cursor-pointer"
              >
                {state.privacyMasked ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>

            <div className="flex flex-col items-center gap-2 bg-slate-900/[0.04] dark:bg-white/[0.05] p-1 rounded-full border border-slate-900/[0.08] dark:border-white/[0.08]">
              <button
                type="button"
                onClick={() => onSwitchView('app')}
                aria-label="App Workspace view"
                title="App Workspace"
                className="w-9 h-9 rounded-full bg-slate-900 text-white dark:bg-white dark:text-[#070709] flex items-center justify-center cursor-pointer"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onSwitchView('studio')}
                aria-label="Deal and Invoice Studio view"
                title="Deal & Invoice Studio"
                className="w-9 h-9 rounded-full text-slate-600 hover:text-slate-900 hover:bg-slate-900/[0.08] dark:text-zinc-300 dark:hover:text-white dark:hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Briefcase className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onSwitchView('cashflow')}
                aria-label="Cashflow Calendar view"
                title="Cashflow Calendar"
                className="w-9 h-9 rounded-full text-slate-600 hover:text-slate-900 hover:bg-slate-900/[0.08] dark:text-zinc-300 dark:hover:text-white dark:hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
              >
                <CalendarDays className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onSwitchView('ledger')}
                aria-label="Transaction Ledger view"
                title="Transaction Ledger"
                className="w-9 h-9 rounded-full text-slate-600 hover:text-slate-900 hover:bg-slate-900/[0.08] dark:text-zinc-300 dark:hover:text-white dark:hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onSwitchView('attribution')}
                aria-label="Platform Attribution view"
                title="Platform Attribution"
                className="w-9 h-9 rounded-full text-slate-600 hover:text-slate-900 hover:bg-slate-900/[0.08] dark:text-zinc-300 dark:hover:text-white dark:hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
              >
                <BarChart3 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onSwitchView('settings')}
                aria-label="Account and Split Settings view"
                title="Settings"
                className="w-9 h-9 rounded-full text-slate-600 hover:text-slate-900 hover:bg-slate-900/[0.08] dark:text-zinc-300 dark:hover:text-white dark:hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </aside>
        </div>

        {/* Bottom Floating Frosted Glass Time-Scrubber & Drawer Triggers */}
        <div className="mt-5 flex flex-col md:flex-row items-center justify-between gap-3 relative z-20">
          <div
            className="jutes-scrubber rounded-full px-2.5 py-1.5 flex items-center justify-between gap-1 w-full md:w-auto"
            role="group"
            aria-label="Time window scrubber"
          >
            <button
              type="button"
              onClick={() => stepTimeframe(-1)}
              aria-label="Step to earlier time window"
              className="w-10 h-10 rounded-full hover:bg-slate-900/[0.08] dark:hover:bg-white/15 flex items-center justify-center text-slate-800 dark:text-white transition-colors shrink-0 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1">
              {TIMEFRAMES.map((tf) => {
                const active = state.timeframe === tf;
                return (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => {
                      onSetTimeframe(tf);
                      setSelectedDot(null);
                      setHoveredDotCaption(null);
                    }}
                    aria-pressed={active}
                    className={`px-3.5 py-2 rounded-full text-xs font-semibold transition-all active:scale-[0.97] min-h-[38px] whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white shadow-sm dark:bg-white dark:text-[#070709]'
                        : 'text-slate-700 hover:text-slate-900 hover:bg-slate-900/[0.06] dark:text-white/85 dark:hover:text-white dark:hover:bg-white/10'
                    }`}
                  >
                    {tf}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => stepTimeframe(1)}
              aria-label="Step to later time window"
              className="w-10 h-10 rounded-full hover:bg-slate-900/[0.08] dark:hover:bg-white/15 flex items-center justify-center text-slate-800 dark:text-white transition-colors shrink-0 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2.5 w-full md:w-auto justify-end">
            <button
              type="button"
              onClick={onOpenNewDeal}
              className="flex-1 md:flex-initial px-4 py-2.5 rounded-full bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-[#070709] dark:hover:bg-zinc-200 font-semibold text-xs transition-all active:scale-[0.97] flex items-center justify-center gap-1.5 min-h-[44px] whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Brand Deal</span>
            </button>

            <button
              type="button"
              onClick={onOpenTaxVault}
              className="flex-1 md:flex-initial px-4 py-2.5 rounded-full jutes-glass text-slate-900 dark:text-white font-semibold text-xs hover:border-slate-900/25 dark:hover:border-white/30 transition-all active:scale-[0.97] flex items-center justify-center gap-1.5 min-h-[44px] whitespace-nowrap cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Tax &amp; Split Vault</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Live Telemetry Strip */}
      <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={onOpenTaxVault}
          className="text-left jutes-glass hover:border-pink-500/35 dark:hover:border-[#FF4D94]/45 rounded-[20px] px-4 py-3.5 flex items-center justify-between transition-all active:scale-[0.99] cursor-pointer"
        >
          <div>
            <span className="text-xs text-slate-600 dark:text-zinc-400">Locked Tax Reserve</span>
            <div className="dot-numeral text-lg text-pink-700 dark:text-[#FF4D94] mt-0.5">
              {formatMoney(metrics.taxUSD, state.currency, state.privacyMasked, 2)}
            </div>
          </div>
          <span className="text-xs font-mono-ledger text-slate-600 dark:text-zinc-300">
            {state.taxPct}% rate
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenTaxVault}
          className="text-left jutes-glass hover:border-blue-500/35 dark:hover:border-[#60A5FA]/45 rounded-[20px] px-4 py-3.5 flex items-center justify-between transition-all active:scale-[0.99] cursor-pointer"
        >
          <div>
            <span className="text-xs text-slate-600 dark:text-zinc-400">Manager Commission</span>
            <div className="dot-numeral text-lg text-blue-700 dark:text-[#60A5FA] mt-0.5">
              {formatMoney(metrics.mgrUSD, state.currency, state.privacyMasked, 2)}
            </div>
          </div>
          <span className="text-xs font-mono-ledger text-slate-600 dark:text-zinc-300">
            {state.mgrPct}% split
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSwitchView('studio')}
          className="text-left jutes-glass hover:border-emerald-500/35 dark:hover:border-emerald-400/40 rounded-[20px] px-4 py-3.5 flex items-center justify-between transition-all active:scale-[0.99] cursor-pointer"
        >
          <div>
            <span className="text-xs text-slate-600 dark:text-zinc-300">Active Deal Pipeline</span>
            <div className="dot-numeral text-lg text-slate-900 dark:text-white mt-0.5">
              {formatMoney(metrics.pipelineTotalUSD, state.currency, state.privacyMasked, 2)}
            </div>
          </div>
          <span className="text-xs font-mono-ledger text-emerald-700 dark:text-emerald-300 font-semibold">
            {metrics.upcomingDeals.length} active
          </span>
        </button>
      </div>

      {/* Quiet Local Backup & Ledger Strip */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 px-2 text-xs text-slate-700 dark:text-zinc-200/90">
        <button
          type="button"
          onClick={() => onSwitchView('ledger')}
          className="inline-flex items-center gap-1.5 hover:text-slate-950 dark:hover:text-white transition-colors min-h-[38px] cursor-pointer"
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>
            {state.ledger.length} logged ledger {state.ledger.length === 1 ? 'entry' : 'entries'}
          </span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/80 hover:bg-white dark:bg-[#101014]/80 dark:hover:bg-[#1E1E26] border border-slate-900/12 dark:border-white/12 text-slate-700 hover:text-slate-950 dark:text-zinc-200 dark:hover:text-white min-h-[38px] transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>

          {confirmingReset ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onResetDemoData();
                  setConfirmingReset(false);
                }}
                className="px-3 py-1.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white font-semibold min-h-[38px] cursor-pointer"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmingReset(false)}
                className="px-3 py-1.5 rounded-full bg-slate-900/[0.08] hover:bg-slate-900/[0.14] dark:bg-white/10 dark:hover:bg-white/20 text-slate-800 dark:text-zinc-200 min-h-[38px] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmingReset(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/80 hover:border-rose-500/45 dark:bg-[#101014]/80 dark:hover:border-rose-400/50 border border-slate-900/12 dark:border-white/12 text-slate-700 hover:text-rose-700 dark:text-zinc-200 dark:hover:text-rose-200 min-h-[38px] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Data</span>
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
