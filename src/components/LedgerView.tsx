import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUpRight,
  Download,
  RotateCcw,
  Search,
} from 'lucide-react';
import { JutesState, LedgerBucket } from '../types/jutes';
import {
  filterLedgerEntries,
  formatMoney,
  serializeLedgerCsv,
  summarizeLedger,
} from '../utils/ledger';
import { HoverGlowCard } from './HoverGlowCard';

interface LedgerViewProps {
  state: JutesState;
  onOpenDealInStudio: (dealId: string) => void;
  onGoToStudio: () => void;
  onOpenTransfer: () => void;
  onExportJson: () => void;
  onResetDemoData: () => void;
}

const BUCKET_FILTERS: Array<{ id: 'ALL' | LedgerBucket; label: string }> = [
  { id: 'ALL', label: 'All Buckets' },
  { id: 'OPERATING', label: 'Operating' },
  { id: 'TAX_RESERVE', label: 'Tax Reserve' },
  { id: 'COMMISSION_ESCROW', label: 'Manager Escrow' },
  { id: 'EXTERNAL_BANK', label: 'External Bank' },
];

function bucketDisplayName(bucket: LedgerBucket): string {
  switch (bucket) {
    case 'OPERATING':
      return 'Operating';
    case 'TAX_RESERVE':
      return 'Tax Reserve';
    case 'COMMISSION_ESCROW':
      return 'Manager Escrow';
    case 'EXTERNAL_BANK':
      return 'External Bank';
  }
}

function formatEntryDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  return date.toLocaleString('en-US', {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function LedgerView({
  state,
  onOpenDealInStudio,
  onGoToStudio,
  onOpenTransfer,
  onExportJson,
  onResetDemoData,
}: LedgerViewProps) {
  const [bucketFilter, setBucketFilter] = useState<'ALL' | LedgerBucket>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmingReset, setConfirmingReset] = useState(false);

  const filtered = useMemo(
    () => filterLedgerEntries(state.ledger, bucketFilter, searchQuery),
    [state.ledger, bucketFilter, searchQuery],
  );

  const summary = useMemo(() => summarizeLedger(filtered), [filtered]);

  const handleDownloadCsv = () => {
    const csv = serializeLedgerCsv(filtered);
    triggerDownload(
      `jutes-ledger-${new Date().toISOString().slice(0, 10)}.csv`,
      csv,
      'text/csv;charset=utf-8',
    );
  };

  return (
    <section
      aria-label="Double-Entry Transaction Ledger"
      className="max-w-[1260px] mx-auto px-3 sm:px-6 pt-5 pb-16 space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-900/12 dark:border-white/15 pb-5">
        <div>
          <p className="text-xs font-mono-ledger text-pink-700 dark:text-[#FF6AA8]">
            Double-Entry Journal · Splits &amp; Transfers
          </p>
          <h1 className="font-display text-2xl sm:text-4xl font-bold text-slate-900 dark:text-white mt-1">
            Transaction Ledger
          </h1>
          <p className="text-sm text-slate-600 dark:text-zinc-200/90 mt-1.5 max-w-2xl">
            Every settled brand deal logs balanced operating, tax reserve, and manager
            escrow splits alongside outgoing bank transfers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={filtered.length === 0}
            className="px-4 py-2.5 rounded-full jutes-glass text-xs font-semibold text-slate-900 dark:text-white hover:border-slate-900/25 dark:hover:border-white/35 disabled:opacity-45 disabled:cursor-not-allowed transition-colors min-h-[44px] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={onOpenTransfer}
            className="px-4 py-2.5 rounded-full bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-[#070709] dark:hover:bg-zinc-200 font-semibold text-xs transition-all active:scale-[0.97] min-h-[44px] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>Send Transfer</span>
          </button>
        </div>
      </div>

      {/* 3 Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <HoverGlowCard className="jutes-glass rounded-[22px] p-5">
          <div className="relative z-20">
            <span className="text-xs text-slate-600 dark:text-zinc-200">Total Credits Logged</span>
            <div
              data-testid="ledger-credits-total"
              className="dot-numeral text-2xl sm:text-3xl text-emerald-700 dark:text-emerald-300 mt-2"
            >
              {formatMoney(summary.creditsUSD, state.currency, state.privacyMasked, 2)}
            </div>
            <span className="text-[11px] font-mono-ledger text-slate-600 dark:text-zinc-300 mt-1.5 block">
              {filtered.filter((e) => e.direction === 'credit').length} credit entries
            </span>
          </div>
        </HoverGlowCard>

        <HoverGlowCard className="jutes-glass rounded-[22px] p-5">
          <div className="relative z-20">
            <span className="text-xs text-slate-600 dark:text-zinc-200">Total Debits Logged</span>
            <div
              data-testid="ledger-debits-total"
              className="dot-numeral text-2xl sm:text-3xl text-pink-700 dark:text-[#FF6AA8] mt-2"
            >
              {formatMoney(summary.debitsUSD, state.currency, state.privacyMasked, 2)}
            </div>
            <span className="text-[11px] font-mono-ledger text-slate-600 dark:text-zinc-300 mt-1.5 block">
              {filtered.filter((e) => e.direction === 'debit').length} debit entries
            </span>
          </div>
        </HoverGlowCard>

        <HoverGlowCard className="card-upcoming rounded-[22px] p-5">
          <div className="relative z-20">
            <span className="text-xs text-white/90">Net Logged Movement</span>
            <div
              data-testid="ledger-net-total"
              className="dot-numeral text-2xl sm:text-3xl text-white mt-2"
            >
              {formatMoney(summary.netUSD, state.currency, state.privacyMasked, 2)}
            </div>
            <span className="text-[11px] font-mono-ledger text-white/85 mt-1.5 block">
              {filtered.length} matching {filtered.length === 1 ? 'entry' : 'entries'}
            </span>
          </div>
        </HoverGlowCard>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Filter ledger by bucket"
        >
          {BUCKET_FILTERS.map((b) => {
            const active = bucketFilter === b.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setBucketFilter(b.id)}
                aria-pressed={active}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-all active:scale-[0.97] min-h-[40px] whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-[#070709] dark:border-white'
                    : 'bg-white/75 text-slate-700 hover:text-slate-950 border-slate-900/12 hover:border-slate-900/25 dark:bg-[#101014]/90 dark:text-zinc-200 dark:hover:text-white dark:border-white/15 dark:hover:border-white/30'
                }`}
              >
                {b.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-[290px]">
          <label htmlFor="ledger-search-input" className="sr-only">
            Search ledger entries
          </label>
          <Search
            className="w-4 h-4 text-slate-500 dark:text-zinc-300 pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            id="ledger-search-input"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search brand, invoice, or rail..."
            className="w-full pl-10 pr-4 py-2.5 rounded-full bg-white/85 dark:bg-[#101014]/95 border border-slate-900/14 dark:border-white/15 text-xs text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 min-h-[42px] focus-visible:outline-2 focus-visible:outline-[#FF1E7A]"
          />
        </div>
      </div>

      {/* Ledger Table / Actionable Empty State */}
      <div className="jutes-glass rounded-[24px] p-5 sm:p-6">
        {state.ledger.length === 0 ? (
          <div className="py-10 text-center space-y-5">
            <div className="space-y-2 max-w-lg mx-auto">
              <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                No ledger entries recorded yet
              </h2>
              <p className="text-sm text-slate-600 dark:text-zinc-300">
                Settle any brand deal in Deal Studio or execute a bank transfer to generate
                balanced Operating, Tax Reserve, and Manager Escrow rows automatically.
              </p>
            </div>

            <div className="max-w-2xl mx-auto text-left opacity-70 border border-slate-900/12 dark:border-white/10 rounded-[16px] p-3.5 space-y-2">
              <p className="text-[11px] font-mono-ledger text-slate-600 dark:text-zinc-300">
                Example journal split when a $10,200 deal settles
              </p>
              <div className="flex items-center justify-between text-xs font-mono-ledger text-slate-800 dark:text-zinc-200 border-t border-slate-900/10 dark:border-white/10 pt-2">
                <span>Operating · Net creator take-home</span>
                <span className="text-emerald-700 dark:text-emerald-300">+$7,140.00</span>
              </div>
              <div className="flex items-center justify-between text-xs font-mono-ledger text-slate-800 dark:text-zinc-200">
                <span>Tax Reserve · Withheld (20%)</span>
                <span className="text-emerald-700 dark:text-emerald-300">+$2,040.00</span>
              </div>
              <div className="flex items-center justify-between text-xs font-mono-ledger text-slate-800 dark:text-zinc-200">
                <span>Manager Escrow · Split (10%)</span>
                <span className="text-emerald-700 dark:text-emerald-300">+$1,020.00</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onGoToStudio}
                className="px-5 py-2.5 rounded-full bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-[#070709] dark:hover:bg-zinc-200 font-semibold text-xs min-h-[44px] cursor-pointer"
              >
                Open Deal Studio
              </button>
              <button
                type="button"
                onClick={onOpenTransfer}
                className="px-5 py-2.5 rounded-full jutes-glass text-slate-900 dark:text-white font-semibold text-xs hover:border-slate-900/25 dark:hover:border-white/35 min-h-[44px] cursor-pointer"
              >
                Send Instant Transfer
              </button>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-10 text-center space-y-3">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              No matching entries for your filter
            </h2>
            <p className="text-sm text-slate-600 dark:text-zinc-300">
              Try clearing your search term or switching back to all buckets.
            </p>
            <button
              type="button"
              onClick={() => {
                setBucketFilter('ALL');
                setSearchQuery('');
              }}
              className="px-4 py-2 rounded-full bg-slate-900 text-white dark:bg-white dark:text-[#070709] text-xs font-semibold min-h-[40px] cursor-pointer"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-900/12 dark:border-white/12 text-[11px] font-mono-ledger text-slate-600 dark:text-zinc-300">
                  <th className="py-3 pr-4 font-medium">Timestamp</th>
                  <th className="py-3 px-4 font-medium">Entry &amp; Reference</th>
                  <th className="py-3 px-4 font-medium">Bucket</th>
                  <th className="py-3 px-4 font-medium">Direction</th>
                  <th className="py-3 px-4 font-medium text-right">Amount</th>
                  <th className="py-3 pl-4 font-medium text-right">Deal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/[0.07] dark:divide-white/[0.08]">
                {filtered.map((entry) => {
                  const isCredit = entry.direction === 'credit';
                  const hasDeal =
                    Boolean(entry.dealId) &&
                    state.deals.some((d) => d.id === entry.dealId);
                  return (
                    <tr
                      key={entry.id}
                      className="hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.04] transition-colors"
                    >
                      <td className="py-3.5 pr-4 font-mono-ledger text-xs text-slate-600 dark:text-zinc-300 whitespace-nowrap">
                        {formatEntryDate(entry.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 min-w-[200px]">
                        <div className="font-medium text-slate-900 dark:text-white">
                          {entry.description}
                        </div>
                        {entry.reference && (
                          <div className="text-[11px] font-mono-ledger text-slate-600 dark:text-zinc-300 mt-0.5">
                            {entry.reference}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono-ledger text-xs text-slate-700 dark:text-zinc-200 whitespace-nowrap">
                        {bucketDisplayName(entry.bucket)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`font-mono-ledger text-xs font-semibold capitalize ${
                            isCredit
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : 'text-pink-700 dark:text-[#FF6AA8]'
                          }`}
                        >
                          {entry.direction}
                        </span>
                      </td>
                      <td
                        className={`py-3.5 px-4 dot-numeral text-sm sm:text-base text-right whitespace-nowrap ${
                          isCredit
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-pink-700 dark:text-[#FF6AA8]'
                        }`}
                      >
                        {state.privacyMasked
                          ? '••••'
                          : `${isCredit ? '+' : '-'}${formatMoney(entry.amountUSD, state.currency, false, 2)}`}
                      </td>
                      <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                        {hasDeal && entry.dealId ? (
                          <button
                            type="button"
                            onClick={() => onOpenDealInStudio(entry.dealId!)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-900/[0.06] hover:bg-slate-900 hover:text-white dark:bg-white/10 dark:hover:bg-white dark:hover:text-[#070709] text-slate-800 dark:text-white text-xs font-semibold transition-colors min-h-[36px] cursor-pointer"
                          >
                            <span>View</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400 dark:text-zinc-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Workspace Data & Backup Controls */}
      <div className="jutes-glass rounded-[22px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Local Workspace Backup
          </h2>
          <p className="text-xs text-slate-600 dark:text-zinc-300 mt-0.5">
            All deals, splits, and ledger entries save locally in this browser. Export a
            JSON backup anytime or reset back to the starter deals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onExportJson}
            className="px-4 py-2.5 rounded-full bg-slate-900/[0.06] hover:bg-slate-900/[0.12] dark:bg-white/10 dark:hover:bg-white/20 text-xs font-semibold text-slate-900 dark:text-white min-h-[42px] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>

          {confirmingReset ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetDemoData();
                  setConfirmingReset(false);
                }}
                className="px-4 py-2.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold min-h-[42px] whitespace-nowrap cursor-pointer"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmingReset(false)}
                className="px-3.5 py-2.5 rounded-full bg-slate-900/[0.08] hover:bg-slate-900/[0.14] dark:bg-white/10 dark:hover:bg-white/20 text-slate-800 dark:text-zinc-200 text-xs font-semibold min-h-[42px] whitespace-nowrap cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmingReset(true)}
              className="px-4 py-2.5 rounded-full border border-slate-900/14 hover:border-rose-500/45 dark:border-white/15 dark:hover:border-rose-400/50 text-xs font-semibold text-slate-700 hover:text-rose-700 dark:text-zinc-200 dark:hover:text-rose-200 min-h-[42px] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Data</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
