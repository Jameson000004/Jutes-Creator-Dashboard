import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  Pencil,
  Plus,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  BrandDeal,
  ChannelName,
  DEAL_STAGES,
  DealStage,
  InvoiceDetails,
  JutesState,
  PaymentTerms,
} from '../types/jutes';
import {
  deliverableProgress,
  formatMoney,
  validateDealEditInput,
  validateDeliverableLabel,
  validateMilestoneInput,
} from '../utils/ledger';
import { HoverGlowCard } from './HoverGlowCard';
import { InvoiceBuilderPanel } from './InvoiceBuilderPanel';

interface DealStudioViewProps {
  state: JutesState;
  stageFilter: 'all' | DealStage;
  selectedDealId: string;
  onSetStageFilter: (stage: 'all' | DealStage) => void;
  onSelectDeal: (dealId: string) => void;
  onChangeDealStage: (dealId: string, stage: DealStage) => void;
  onUpdateDeal: (
    dealId: string,
    patch: Pick<
      BrandDeal,
      'brand' | 'campaign' | 'invoiceNo' | 'amountUSD' | 'channel' | 'terms' | 'payoutDate'
    >,
  ) => void;
  onDeleteDeal: (dealId: string) => void;
  onToggleDeliverable: (dealId: string, deliverableId: string) => void;
  onAddDeliverable: (dealId: string, label: string) => void;
  onUpdateDeliverable: (dealId: string, deliverableId: string, label: string) => void;
  onDeleteDeliverable: (dealId: string, deliverableId: string) => void;
  onCycleMilestone: (dealId: string, milestoneId: string) => void;
  onAddMilestone: (dealId: string, label: string, pct: number) => void;
  onUpdateMilestone: (
    dealId: string,
    milestoneId: string,
    label: string,
    pct: number,
  ) => void;
  onDeleteMilestone: (dealId: string, milestoneId: string) => void;
  onSettleDeal: (dealId: string) => void;
  onSaveInvoice: (
    dealId: string,
    details: InvoiceDetails,
    syncedAmountUSD?: number,
    updatedDueDate?: string,
  ) => void;
  onNotify: (message: string) => void;
  senderName: string;
  senderEmail: string;
  payoutRailLabel: string;
  onOpenNewDeal: () => void;
  onOpenTaxVault: () => void;
}

export function DealStudioView({
  state,
  stageFilter,
  selectedDealId,
  onSetStageFilter,
  onSelectDeal,
  onChangeDealStage,
  onUpdateDeal,
  onDeleteDeal,
  onToggleDeliverable,
  onAddDeliverable,
  onUpdateDeliverable,
  onDeleteDeliverable,
  onCycleMilestone,
  onAddMilestone,
  onUpdateMilestone,
  onDeleteMilestone,
  onSettleDeal,
  onSaveInvoice,
  onNotify,
  senderName,
  senderEmail,
  payoutRailLabel,
  onOpenNewDeal,
  onOpenTaxVault,
}: DealStudioViewProps) {
  const filteredDeals =
    stageFilter === 'all'
      ? state.deals
      : state.deals.filter((d) => d.stage === stageFilter);

  const activeDeal =
    filteredDeals.find((d) => d.id === selectedDealId) || filteredDeals[0] || null;

  // Edit Deal metadata state
  const [editingDeal, setEditingDeal] = useState(false);
  const [editBrand, setEditBrand] = useState('');
  const [editCampaign, setEditCampaign] = useState('');
  const [editInvoiceNo, setEditInvoiceNo] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editChannel, setEditChannel] = useState<ChannelName>('YouTube');
  const [editTerms, setEditTerms] = useState<PaymentTerms>('Net 30');
  const [editPayoutDate, setEditPayoutDate] = useState('');
  const [editDealError, setEditDealError] = useState<string | null>(null);
  const [confirmDeleteDeal, setConfirmDeleteDeal] = useState(false);

  // Deliverables add/edit state
  const [newDelivLabel, setNewDelivLabel] = useState('');
  const [delivError, setDelivError] = useState<string | null>(null);
  const [editingDelivId, setEditingDelivId] = useState<string | null>(null);
  const [editingDelivLabel, setEditingDelivLabel] = useState('');

  // Milestones add/edit state
  const [newMsLabel, setNewMsLabel] = useState('');
  const [newMsPct, setNewMsPct] = useState('50');
  const [msError, setMsError] = useState<string | null>(null);
  const [editingMsId, setEditingMsId] = useState<string | null>(null);
  const [editingMsLabel, setEditingMsLabel] = useState('');
  const [editingMsPct, setEditingMsPct] = useState('');

  useEffect(() => {
    setEditingDeal(false);
    setConfirmDeleteDeal(false);
    setEditDealError(null);
    setEditingDelivId(null);
    setDelivError(null);
    setEditingMsId(null);
    setMsError(null);
  }, [activeDeal?.id]);

  const startEditDeal = (deal: BrandDeal) => {
    setEditBrand(deal.brand);
    setEditCampaign(deal.campaign);
    setEditInvoiceNo(deal.invoiceNo);
    setEditAmount(String(deal.amountUSD));
    setEditChannel(deal.channel);
    setEditTerms(deal.terms);
    setEditPayoutDate(deal.payoutDate);
    setEditDealError(null);
    setConfirmDeleteDeal(false);
    setEditingDeal(true);
  };

  const handleSaveDealEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDeal) return;
    const numericAmt = Number(editAmount);
    const err = validateDealEditInput({
      brand: editBrand,
      campaign: editCampaign,
      invoiceNo: editInvoiceNo,
      amountUSD: numericAmt,
      payoutDate: editPayoutDate,
    });
    if (err) {
      setEditDealError(err);
      return;
    }
    onUpdateDeal(activeDeal.id, {
      brand: editBrand.trim(),
      campaign: editCampaign.trim(),
      invoiceNo: editInvoiceNo.trim(),
      amountUSD: numericAmt,
      channel: editChannel,
      terms: editTerms,
      payoutDate: editPayoutDate,
    });
    setEditingDeal(false);
    setEditDealError(null);
  };

  const handleAddDeliverableSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDeal) return;
    const err = validateDeliverableLabel(newDelivLabel);
    if (err) {
      setDelivError(err);
      return;
    }
    onAddDeliverable(activeDeal.id, newDelivLabel.trim());
    setNewDelivLabel('');
    setDelivError(null);
  };

  const handleSaveDeliverableEdit = (deliverableId: string) => {
    if (!activeDeal) return;
    const err = validateDeliverableLabel(editingDelivLabel);
    if (err) {
      setDelivError(err);
      return;
    }
    onUpdateDeliverable(activeDeal.id, deliverableId, editingDelivLabel.trim());
    setEditingDelivId(null);
    setDelivError(null);
  };

  const handleAddMilestoneSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDeal) return;
    const pctNum = Number(newMsPct);
    const err = validateMilestoneInput(newMsLabel, pctNum);
    if (err) {
      setMsError(err);
      return;
    }
    onAddMilestone(activeDeal.id, newMsLabel.trim(), Math.round(pctNum));
    setNewMsLabel('');
    setNewMsPct('50');
    setMsError(null);
  };

  const handleSaveMilestoneEdit = (milestoneId: string) => {
    if (!activeDeal) return;
    const pctNum = Number(editingMsPct);
    const err = validateMilestoneInput(editingMsLabel, pctNum);
    if (err) {
      setMsError(err);
      return;
    }
    onUpdateMilestone(activeDeal.id, milestoneId, editingMsLabel.trim(), Math.round(pctNum));
    setEditingMsId(null);
    setMsError(null);
  };

  return (
    <section
      aria-label="Deal and Invoice Studio"
      className="max-w-[1260px] mx-auto px-3 sm:px-6 pt-5 pb-16 space-y-6"
    >
      {/* Header */}
      <div className="print-hide flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-900/12 dark:border-white/15 pb-5">
        <div>
          <p className="text-xs font-mono-ledger text-pink-700 dark:text-[#FF6AA8]">
            Commercial Pipeline · Billing
          </p>
          <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#121318] dark:text-white mt-1">
            Deal &amp; Invoice Studio
          </h1>
          <p className="text-sm text-slate-600 dark:text-zinc-200/90 mt-1.5 max-w-2xl">
            Edit deals, deliverables, and milestone tranches, adjust tax and commission
            splits, and settle invoices straight into your Total Balance and ledger.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenTaxVault}
            className="px-4 py-2.5 rounded-full jutes-glass text-xs font-semibold text-[#121318] dark:text-white hover:border-slate-900/30 dark:hover:border-white/35 transition-colors min-h-[44px] flex items-center gap-1.5 whitespace-nowrap cursor-pointer active:scale-[0.97]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>
              Splits {state.taxPct}% / {state.mgrPct}%
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenNewDeal}
            className="px-4 py-2.5 rounded-full bg-[#121318] text-[#F8FAFC] hover:bg-[#1E222D] dark:bg-white dark:text-[#070709] font-semibold text-xs dark:hover:bg-zinc-200 transition-colors min-h-[44px] flex items-center gap-1.5 whitespace-nowrap cursor-pointer active:scale-[0.97]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Brand Deal</span>
          </button>
        </div>
      </div>

      {/* 6-Stage Pipeline Filter Bar */}
      <div
        className="print-hide flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Filter deals by stage"
      >
        {DEAL_STAGES.map((st) => {
          const items =
            st === 'all' ? state.deals : state.deals.filter((d) => d.stage === st);
          const sumUSD = items.reduce((s, d) => s + Number(d.amountUSD || 0), 0);
          const active = stageFilter === st;
          return (
            <button
              key={st}
              type="button"
              onClick={() => onSetStageFilter(st)}
              aria-pressed={active}
              className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors min-h-[40px] whitespace-nowrap cursor-pointer active:scale-[0.97] ${
                active
                  ? 'bg-[#121318] text-[#F8FAFC] border-[#121318] dark:bg-white dark:text-[#070709] dark:border-white'
                  : 'bg-white/75 text-slate-700 hover:text-[#121318] border-slate-900/12 hover:border-slate-900/28 dark:bg-[#101014]/92 dark:text-zinc-200 dark:hover:text-white dark:border-white/15 dark:hover:border-white/30'
              }`}
            >
              <span className="capitalize">{st}</span>
              <span className="mx-1.5 opacity-55">·</span>
              <span className="font-mono-ledger">
                {items.length} · {formatMoney(sumUSD, state.currency, state.privacyMasked, 0)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Empty Stage State */}
      {!activeDeal ? (
        <div className="jutes-glass rounded-[24px] p-8 sm:p-10 text-center space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#121318] dark:text-white">
            No deals in <span className="capitalize">{stageFilter}</span> yet
          </h2>
          <p className="text-sm text-slate-600 dark:text-zinc-300 max-w-md mx-auto">
            Brand sponsorships moved into this stage will appear here with deliverables,
            milestone tranches, and live invoice previews.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {stageFilter !== 'all' && (
              <button
                type="button"
                onClick={() => onSetStageFilter('all')}
                className="px-4 py-2.5 rounded-full jutes-glass text-xs font-semibold text-[#121318] dark:text-white hover:border-slate-900/30 dark:hover:border-white/30 min-h-[44px] cursor-pointer"
              >
                Show All Deals
              </button>
            )}
            <button
              type="button"
              onClick={onOpenNewDeal}
              className="px-5 py-2.5 rounded-full bg-[#121318] text-[#F8FAFC] hover:bg-[#1E222D] dark:bg-white dark:text-[#070709] font-semibold text-xs dark:hover:bg-zinc-200 min-h-[44px] cursor-pointer"
            >
              Add Brand Deal
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Scrollable Deal List */}
          <div
            className="print-hide lg:col-span-4 space-y-2.5 lg:max-h-[820px] lg:overflow-y-auto jutes-scroll pr-1"
            role="list"
            aria-label="Brand deals list"
          >
            {filteredDeals.map((deal) => {
              const active = deal.id === activeDeal.id;
              const prog = deliverableProgress(deal);
              return (
                <button
                  key={deal.id}
                  type="button"
                  role="listitem"
                  onClick={() => onSelectDeal(deal.id)}
                  aria-current={active ? 'true' : undefined}
                  className={`w-full text-left rounded-[20px] p-4 border transition-colors cursor-pointer ${
                    active
                      ? 'jutes-glass border-[#FF1E7A]/65 dark:border-[#FF1E7A]/75'
                      : 'bg-white/75 hover:bg-white border-slate-900/10 dark:bg-[#14141A]/94 dark:hover:bg-[#1E1E26] dark:border-white/10'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-zinc-300">
                        <span className="capitalize font-medium text-[#121318] dark:text-white">
                          {deal.stage}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-ledger">{deal.terms}</span>
                      </div>
                      <h3 className="font-display font-bold text-base text-[#121318] dark:text-white mt-0.5 truncate">
                        {deal.brand}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-zinc-300 truncate mt-0.5">
                        {deal.campaign}
                      </p>
                    </div>
                    <span className="dot-numeral text-lg text-[#121318] dark:text-white shrink-0">
                      {formatMoney(deal.amountUSD, state.currency, state.privacyMasked, 0)}
                    </span>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-900/[0.08] dark:border-white/[0.08] flex items-center justify-between text-[11px] font-mono-ledger text-slate-600 dark:text-zinc-300">
                    <span>
                      {deal.channel} · {prog.done}/{prog.total} done
                    </span>
                    <span>{deal.payoutDate}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Detailed Inspector + Branded Invoice Preview */}
          <div className="lg:col-span-8 space-y-5 min-w-0">
            {(() => {
              const prog = deliverableProgress(activeDeal);
              const isSettled = activeDeal.stage === 'settled';
              const milestonePctSum = activeDeal.milestones.reduce((s, ms) => s + ms.pct, 0);

              return (
                <>
                  <HoverGlowCard
                    maxTilt={0}
                    className="print-hide jutes-glass rounded-[24px] p-5 sm:p-6 space-y-5"
                  >
                    {/* Deal Inspector Header / Inline Edit Form */}
                    {editingDeal ? (
                      <form
                        onSubmit={handleSaveDealEdit}
                        className="space-y-3.5 border-b border-slate-900/12 dark:border-white/12 pb-5 relative z-20"
                        noValidate
                      >
                        <div className="flex items-center justify-between">
                          <h2 className="font-display text-lg font-bold text-[#121318] dark:text-white">
                            Edit Brand Deal
                          </h2>
                          <button
                            type="button"
                            onClick={() => setEditingDeal(false)}
                            aria-label="Cancel editing deal"
                            className="w-9 h-9 rounded-full bg-slate-900/[0.08] hover:bg-slate-900/[0.15] text-[#121318] dark:bg-white/10 dark:hover:bg-white/20 flex items-center justify-center dark:text-white cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label
                              htmlFor="edit-deal-brand"
                              className="block text-xs text-slate-700 dark:text-zinc-200 mb-1"
                            >
                              Brand Sponsor
                            </label>
                            <input
                              id="edit-deal-brand"
                              type="text"
                              value={editBrand}
                              onChange={(e) => setEditBrand(e.target.value)}
                              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#070709] border border-slate-900/15 dark:border-white/18 text-xs text-[#121318] dark:text-white focus-visible:outline-2 focus-visible:outline-[#FF1E7A]"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="edit-deal-campaign"
                              className="block text-xs text-slate-700 dark:text-zinc-200 mb-1"
                            >
                              Campaign Title
                            </label>
                            <input
                              id="edit-deal-campaign"
                              type="text"
                              value={editCampaign}
                              onChange={(e) => setEditCampaign(e.target.value)}
                              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#070709] border border-slate-900/15 dark:border-white/18 text-xs text-[#121318] dark:text-white focus-visible:outline-2 focus-visible:outline-[#FF1E7A]"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div>
                            <label
                              htmlFor="edit-deal-invoice"
                              className="block text-xs text-slate-700 dark:text-zinc-200 mb-1"
                            >
                              Invoice Number
                            </label>
                            <input
                              id="edit-deal-invoice"
                              type="text"
                              value={editInvoiceNo}
                              onChange={(e) => setEditInvoiceNo(e.target.value)}
                              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#070709] border border-slate-900/15 dark:border-white/18 font-mono-ledger text-xs text-[#121318] dark:text-white"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="edit-deal-amount"
                              className="block text-xs text-slate-700 dark:text-zinc-200 mb-1"
                            >
                              Gross Value (USD)
                            </label>
                            <input
                              id="edit-deal-amount"
                              type="number"
                              min={100}
                              step="any"
                              value={editAmount}
                              onChange={(e) => setEditAmount(e.target.value)}
                              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#070709] border border-slate-900/15 dark:border-white/18 dot-numeral text-sm text-[#121318] dark:text-white"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="edit-deal-date"
                              className="block text-xs text-slate-700 dark:text-zinc-200 mb-1"
                            >
                              Settlement Date
                            </label>
                            <input
                              id="edit-deal-date"
                              type="date"
                              value={editPayoutDate}
                              onChange={(e) => setEditPayoutDate(e.target.value)}
                              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#070709] border border-slate-900/15 dark:border-white/18 text-xs text-[#121318] dark:text-white [color-scheme:light] dark:[color-scheme:dark]"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label
                              htmlFor="edit-deal-channel"
                              className="block text-xs text-slate-700 dark:text-zinc-200 mb-1"
                            >
                              Channel
                            </label>
                            <div className="relative">
                              <select
                                id="edit-deal-channel"
                                value={editChannel}
                                onChange={(e) => setEditChannel(e.target.value as ChannelName)}
                                className="w-full appearance-none pl-3.5 pr-9 py-2.5 rounded-xl bg-white dark:bg-[#070709] border border-slate-900/15 dark:border-white/18 text-xs text-[#121318] dark:text-white cursor-pointer"
                              >
                                <option value="YouTube">YouTube</option>
                                <option value="TikTok">TikTok</option>
                                <option value="Instagram">Instagram</option>
                              </select>
                              <ChevronDown
                                className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-300 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                                aria-hidden="true"
                              />
                            </div>
                          </div>
                          <div>
                            <label
                              htmlFor="edit-deal-terms"
                              className="block text-xs text-slate-700 dark:text-zinc-200 mb-1"
                            >
                              Payment Terms
                            </label>
                            <div className="relative">
                              <select
                                id="edit-deal-terms"
                                value={editTerms}
                                onChange={(e) => setEditTerms(e.target.value as PaymentTerms)}
                                className="w-full appearance-none pl-3.5 pr-9 py-2.5 rounded-xl bg-white dark:bg-[#070709] border border-slate-900/15 dark:border-white/18 text-xs text-[#121318] dark:text-white cursor-pointer"
                              >
                                <option value="Net 15">Net 15</option>
                                <option value="Net 30">Net 30</option>
                                <option value="Net 60">Net 60</option>
                              </select>
                              <ChevronDown
                                className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-300 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                                aria-hidden="true"
                              />
                            </div>
                          </div>
                        </div>

                        {editDealError && (
                          <p
                            role="alert"
                            className="text-xs text-rose-700 bg-rose-500/10 border border-rose-500/30 dark:text-rose-200 dark:bg-rose-500/15 dark:border-rose-400/30 rounded-xl px-3 py-2"
                          >
                            {editDealError}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setEditingDeal(false)}
                            className="px-4 py-2 rounded-full bg-slate-900/[0.08] hover:bg-slate-900/[0.14] text-[#121318] dark:bg-white/10 dark:hover:bg-white/20 text-xs font-semibold dark:text-white min-h-[40px] cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="px-5 py-2 rounded-full bg-[#121318] text-[#F8FAFC] hover:bg-[#1E222D] dark:bg-white dark:text-[#070709] dark:hover:bg-zinc-200 text-xs font-semibold min-h-[40px] cursor-pointer"
                          >
                            Save Changes
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="flex flex-col gap-3 border-b border-slate-900/12 dark:border-white/12 pb-4 relative z-20">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-mono-ledger text-pink-700 dark:text-[#FF6AA8]">
                              {activeDeal.invoiceNo} · {activeDeal.channel} · {activeDeal.terms}
                            </p>
                            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#121318] dark:text-white mt-0.5 truncate">
                              {activeDeal.brand} — {activeDeal.campaign}
                            </h2>
                          </div>

                          <div className="relative shrink-0">
                            <label htmlFor="deal-stage-select" className="sr-only">
                              Deal pipeline stage
                            </label>
                            <select
                              id="deal-stage-select"
                              value={activeDeal.stage}
                              onChange={(e) =>
                                onChangeDealStage(activeDeal.id, e.target.value as DealStage)
                              }
                              className="appearance-none pl-4 pr-10 py-2.5 rounded-full bg-white border border-slate-900/18 text-[#121318] dark:bg-[#070709] dark:border-white/20 text-xs font-semibold dark:text-white min-h-[42px] focus-visible:outline-2 focus-visible:outline-[#FF1E7A] cursor-pointer"
                            >
                              {(['pitch', 'contract', 'deliverable', 'invoiced', 'settled', 'overdue'] as DealStage[]).map(
                                (st) => (
                                  <option key={st} value={st}>
                                    Stage: {st.charAt(0).toUpperCase() + st.slice(1)}
                                  </option>
                                ),
                              )}
                            </select>
                            <ChevronDown
                              className="w-3.5 h-3.5 text-slate-600 dark:text-zinc-200 pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2"
                              aria-hidden="true"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEditDeal(activeDeal)}
                            className="px-3.5 py-2 rounded-full bg-slate-900/[0.08] hover:bg-slate-900/[0.14] text-[#121318] dark:bg-white/10 dark:hover:bg-white/20 text-xs font-semibold dark:text-white min-h-[38px] flex items-center gap-1.5 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit Deal</span>
                          </button>

                          {confirmDeleteDeal ? (
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-rose-700 dark:text-rose-200">
                                Remove {activeDeal.brand}?
                              </span>
                              <button
                                type="button"
                                onClick={() => onDeleteDeal(activeDeal.id)}
                                className="px-3.5 py-2 rounded-full bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white min-h-[38px] cursor-pointer"
                              >
                                Confirm Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteDeal(false)}
                                className="px-3 py-2 rounded-full bg-slate-900/[0.08] hover:bg-slate-900/[0.14] text-slate-800 dark:bg-white/10 dark:hover:bg-white/20 text-xs font-semibold dark:text-zinc-200 min-h-[38px] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteDeal(true)}
                              aria-label={`Delete deal ${activeDeal.brand}`}
                              className="px-3.5 py-2 rounded-full border border-slate-900/15 hover:border-rose-500/50 text-xs font-semibold text-slate-700 hover:text-rose-700 dark:border-white/15 dark:hover:border-rose-400/50 dark:text-zinc-200 dark:hover:text-rose-200 min-h-[38px] flex items-center gap-1.5 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Deliverables Progress Bar */}
                    <div className="relative z-20">
                      <div className="flex items-center justify-between text-xs mb-2">
                        <span className="text-slate-700 dark:text-zinc-200 font-medium">
                          Contract Deliverables Progress
                        </span>
                        <span
                          data-testid="deliverables-progress"
                          className="dot-numeral text-sm text-emerald-700 dark:text-emerald-300"
                        >
                          {prog.pct}% ({prog.done}/{prog.total})
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-900/10 dark:bg-white/12 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${prog.pct}%`,
                            background: 'linear-gradient(90deg, #FF1E7A 0%, #1D4ED8 100%)',
                          }}
                        />
                      </div>
                    </div>

                    {/* Deliverables Checklist with Add / Edit / Delete */}
                    <div className="space-y-2 relative z-20">
                      <h3 className="text-xs font-mono-ledger text-slate-600 dark:text-zinc-300">
                        Deliverables Checklist
                      </h3>
                      {activeDeal.deliverables.length === 0 ? (
                        <p className="text-xs text-slate-600 dark:text-zinc-300 py-2">
                          No deliverables yet. Add your first contracted task below.
                        </p>
                      ) : (
                        activeDeal.deliverables.map((item) => {
                          const isEditing = editingDelivId === item.id;
                          if (isEditing) {
                            return (
                              <div
                                key={item.id}
                                className="p-2.5 rounded-[16px] bg-white dark:bg-[#0B0B0F] border border-[#FF1E7A]/60 flex items-center gap-2"
                              >
                                <label htmlFor={`edit-deliv-${item.id}`} className="sr-only">
                                  Edit deliverable description
                                </label>
                                <input
                                  id={`edit-deliv-${item.id}`}
                                  type="text"
                                  value={editingDelivLabel}
                                  onChange={(e) => setEditingDelivLabel(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      handleSaveDeliverableEdit(item.id);
                                    }
                                    if (e.key === 'Escape') setEditingDelivId(null);
                                  }}
                                  className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#070709] border border-slate-900/15 dark:border-white/15 text-xs text-[#121318] dark:text-white focus-visible:outline-2 focus-visible:outline-[#FF1E7A]"
                                  autoFocus
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSaveDeliverableEdit(item.id)}
                                  aria-label="Save deliverable edit"
                                  className="w-9 h-9 rounded-full bg-[#121318] text-[#F8FAFC] dark:bg-white dark:text-[#070709] flex items-center justify-center shrink-0 cursor-pointer"
                                >
                                  <Check className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingDelivId(null)}
                                  aria-label="Cancel deliverable edit"
                                  className="w-9 h-9 rounded-full bg-slate-900/[0.08] text-[#121318] dark:bg-white/10 dark:text-white flex items-center justify-center shrink-0 cursor-pointer"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            );
                          }
                          return (
                            <div
                              key={item.id}
                              className="p-2.5 pl-3.5 rounded-[16px] bg-white/80 hover:bg-white dark:bg-[#0B0B0F] dark:hover:bg-[#121218] border border-slate-900/10 dark:border-white/12 flex items-center justify-between gap-2 transition-colors"
                            >
                              <button
                                type="button"
                                onClick={() => onToggleDeliverable(activeDeal.id, item.id)}
                                aria-pressed={item.done}
                                className="flex-1 min-w-0 flex items-center gap-3 text-left min-h-[38px] cursor-pointer"
                              >
                                {item.done ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-300 shrink-0" />
                                ) : (
                                  <Circle className="w-4 h-4 text-slate-400 dark:text-zinc-400 shrink-0" />
                                )}
                                <span
                                  className={`text-xs sm:text-sm truncate ${
                                    item.done
                                      ? 'line-through text-slate-500 dark:text-zinc-300/75'
                                      : 'text-[#121318] dark:text-white font-medium'
                                  }`}
                                >
                                  {item.label}
                                </span>
                              </button>

                              <div className="flex items-center gap-1 shrink-0">
                                <span
                                  className={`text-[11px] font-mono-ledger px-1.5 ${
                                    item.done
                                      ? 'text-emerald-700 dark:text-emerald-300'
                                      : 'text-slate-600 dark:text-zinc-300'
                                  }`}
                                >
                                  {item.done ? 'Done' : 'Pending'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingDelivId(item.id);
                                    setEditingDelivLabel(item.label);
                                    setDelivError(null);
                                  }}
                                  aria-label={`Edit deliverable ${item.label}`}
                                  className="w-9 h-9 rounded-full hover:bg-slate-900/[0.08] text-slate-600 hover:text-[#121318] dark:hover:bg-white/12 dark:text-zinc-300 dark:hover:text-white flex items-center justify-center cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteDeliverable(activeDeal.id, item.id)}
                                  aria-label={`Delete deliverable ${item.label}`}
                                  className="w-9 h-9 rounded-full hover:bg-rose-500/15 text-slate-600 hover:text-rose-700 dark:hover:bg-rose-500/20 dark:text-zinc-300 dark:hover:text-rose-200 flex items-center justify-center cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}

                      <form
                        onSubmit={handleAddDeliverableSubmit}
                        className="flex items-center gap-2 pt-1"
                        noValidate
                      >
                        <label htmlFor="new-deliverable-input" className="sr-only">
                          New deliverable description
                        </label>
                        <input
                          id="new-deliverable-input"
                          type="text"
                          value={newDelivLabel}
                          onChange={(e) => setNewDelivLabel(e.target.value)}
                          placeholder="Add a deliverable (e.g. 30s Instagram Reel)"
                          className="flex-1 min-w-0 px-3.5 py-2.5 rounded-full bg-white dark:bg-[#070709] border border-slate-900/15 dark:border-white/15 text-xs text-[#121318] dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-400 min-h-[42px] focus-visible:outline-2 focus-visible:outline-[#FF1E7A]"
                        />
                        <button
                          type="submit"
                          className="px-4 py-2.5 rounded-full bg-slate-900/[0.08] hover:bg-[#121318] hover:text-[#F8FAFC] text-[#121318] dark:bg-white/12 dark:hover:bg-white dark:hover:text-[#070709] text-xs font-semibold dark:text-white min-h-[42px] flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add</span>
                        </button>
                      </form>
                      {delivError && (
                        <p role="alert" className="text-xs text-rose-700 dark:text-rose-200 pl-2">
                          {delivError}
                        </p>
                      )}
                    </div>

                    {/* Milestone Tranches with Add / Edit / Delete */}
                    <div className="space-y-2.5 relative z-20">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-xs font-mono-ledger text-slate-600 dark:text-zinc-300">
                          Milestone Tranches
                        </h3>
                        <span
                          className={`text-[11px] font-mono-ledger ${
                            milestonePctSum === 100
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : 'text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          Allocated: {milestonePctSum}%
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {activeDeal.milestones.map((ms) => {
                          if (editingMsId === ms.id) {
                            return (
                              <div
                                key={ms.id}
                                className="p-3.5 rounded-[16px] bg-white dark:bg-[#0B0B0F] border border-[#FF1E7A]/60 space-y-2"
                              >
                                <div className="flex gap-2">
                                  <label htmlFor={`edit-ms-label-${ms.id}`} className="sr-only">
                                    Edit milestone label
                                  </label>
                                  <input
                                    id={`edit-ms-label-${ms.id}`}
                                    type="text"
                                    value={editingMsLabel}
                                    onChange={(e) => setEditingMsLabel(e.target.value)}
                                    className="flex-1 min-w-0 px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-[#070709] border border-slate-900/15 dark:border-white/15 text-xs text-[#121318] dark:text-white"
                                  />
                                  <label htmlFor={`edit-ms-pct-${ms.id}`} className="sr-only">
                                    Edit milestone percentage
                                  </label>
                                  <input
                                    id={`edit-ms-pct-${ms.id}`}
                                    type="number"
                                    min={1}
                                    max={100}
                                    value={editingMsPct}
                                    onChange={(e) => setEditingMsPct(e.target.value)}
                                    className="w-16 px-2 py-2 rounded-lg bg-slate-50 dark:bg-[#070709] border border-slate-900/15 dark:border-white/15 text-xs font-mono-ledger text-[#121318] dark:text-white"
                                  />
                                </div>
                                <div className="flex justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setEditingMsId(null)}
                                    className="px-3 py-1.5 rounded-full bg-slate-900/[0.08] text-slate-800 dark:bg-white/10 text-xs dark:text-zinc-200 cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSaveMilestoneEdit(ms.id)}
                                    className="px-3 py-1.5 rounded-full bg-[#121318] text-[#F8FAFC] dark:bg-white dark:text-[#070709] text-xs font-semibold cursor-pointer"
                                  >
                                    Save
                                  </button>
                                </div>
                              </div>
                            );
                          }

                          return (
                            <div
                              key={ms.id}
                              className="p-3.5 rounded-[16px] bg-white/80 dark:bg-[#0B0B0F] border border-slate-900/10 hover:border-slate-900/24 dark:border-white/12 dark:hover:border-white/25 transition-colors space-y-2"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => onCycleMilestone(activeDeal.id, ms.id)}
                                  className="flex-1 text-left space-y-1 cursor-pointer min-w-0"
                                >
                                  <div className="flex items-center justify-between text-[11px] font-mono-ledger">
                                    <span className="text-slate-600 dark:text-zinc-300">{ms.pct}% tranche</span>
                                    <span
                                      className={`capitalize font-semibold ${
                                        ms.status === 'paid'
                                          ? 'text-emerald-700 dark:text-emerald-300'
                                          : ms.status === 'invoiced'
                                          ? 'text-blue-700 dark:text-[#60A5FA]'
                                          : 'text-slate-700 dark:text-zinc-200'
                                      }`}
                                    >
                                      {ms.status}
                                    </span>
                                  </div>
                                  <div className="dot-numeral text-lg text-[#121318] dark:text-white">
                                    {formatMoney(
                                      activeDeal.amountUSD * (ms.pct / 100),
                                      state.currency,
                                      state.privacyMasked,
                                      0,
                                    )}
                                  </div>
                                  <p className="text-xs text-slate-700 dark:text-zinc-200 truncate">{ms.label}</p>
                                </button>
                              </div>

                              <div className="flex items-center justify-between border-t border-slate-900/[0.08] dark:border-white/[0.08] pt-2">
                                <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                                  Tap value to cycle status
                                </span>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingMsId(ms.id);
                                      setEditingMsLabel(ms.label);
                                      setEditingMsPct(String(ms.pct));
                                      setMsError(null);
                                    }}
                                    aria-label={`Edit milestone ${ms.label}`}
                                    className="w-8 h-8 rounded-full hover:bg-slate-900/[0.08] text-slate-600 hover:text-[#121318] dark:hover:bg-white/12 dark:text-zinc-300 dark:hover:text-white flex items-center justify-center cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDeleteMilestone(activeDeal.id, ms.id)}
                                    aria-label={`Delete milestone ${ms.label}`}
                                    className="w-8 h-8 rounded-full hover:bg-rose-500/15 text-slate-600 hover:text-rose-700 dark:hover:bg-rose-500/20 dark:text-zinc-300 dark:hover:text-rose-200 flex items-center justify-center cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <form
                        onSubmit={handleAddMilestoneSubmit}
                        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1"
                        noValidate
                      >
                        <label htmlFor="new-ms-label" className="sr-only">
                          New milestone label
                        </label>
                        <input
                          id="new-ms-label"
                          type="text"
                          value={newMsLabel}
                          onChange={(e) => setNewMsLabel(e.target.value)}
                          placeholder="Add milestone (e.g. Usage Rights Release)"
                          className="flex-1 min-w-0 px-3.5 py-2.5 rounded-full bg-white dark:bg-[#070709] border border-slate-900/15 dark:border-white/15 text-xs text-[#121318] dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-400 min-h-[42px]"
                        />
                        <div className="flex items-center gap-2">
                          <label htmlFor="new-ms-pct" className="sr-only">
                            Milestone percentage
                          </label>
                          <input
                            id="new-ms-pct"
                            type="number"
                            min={1}
                            max={100}
                            value={newMsPct}
                            onChange={(e) => setNewMsPct(e.target.value)}
                            className="w-20 px-3 py-2.5 rounded-full bg-white dark:bg-[#070709] border border-slate-900/15 dark:border-white/15 text-xs font-mono-ledger text-[#121318] dark:text-white min-h-[42px]"
                          />
                          <button
                            type="submit"
                            className="px-4 py-2.5 rounded-full bg-slate-900/[0.08] hover:bg-[#121318] hover:text-[#F8FAFC] text-[#121318] dark:bg-white/12 dark:hover:bg-white dark:hover:text-[#070709] text-xs font-semibold dark:text-white min-h-[42px] flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add</span>
                          </button>
                        </div>
                      </form>
                      {msError && (
                        <p role="alert" className="text-xs text-rose-700 dark:text-rose-200 pl-2">
                          {msError}
                        </p>
                      )}
                    </div>
                  </HoverGlowCard>

                  {/* Full Invoice Builder & Branded Print Preview */}
                  <InvoiceBuilderPanel
                    deal={activeDeal}
                    allDeals={state.deals}
                    expenses={state.expenses}
                    currency={state.currency}
                    privacyMasked={state.privacyMasked}
                    taxReservePct={state.taxPct}
                    mgrSplitPct={state.mgrPct}
                    senderName={senderName}
                    senderEmail={senderEmail}
                    payoutRailLabel={payoutRailLabel}
                    isSettled={isSettled}
                    onSaveInvoice={onSaveInvoice}
                    onSettleDeal={onSettleDeal}
                    onNotify={onNotify}
                  />
                </>
              );
            })()}
          </div>
        </div>
      )}
    </section>
  );
}
