import React, { useEffect, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import {
  ChannelName,
  DealStage,
  FX_RATES,
  JutesState,
  PaymentTerms,
} from '../types/jutes';
import {
  ComputedMetrics,
  formatMoney,
  validateNewDealInput,
  validateTransferAmount,
} from '../utils/ledger';
import { PlatformGlyph } from './BrandIcons';

interface TransferModalProps {
  open: boolean;
  state: JutesState;
  metrics: ComputedMetrics;
  onClose: () => void;
  onExecuteTransfer: (usdAmount: number, rail: string) => void;
}

export function TransferModal({
  open,
  state,
  metrics,
  onClose,
  onExecuteTransfer,
}: TransferModalProps) {
  const [amount, setAmount] = useState('1500');
  const [rail, setRail] = useState('ACH Instant Checking •••• 2644');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSuccessMsg(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = Number(amount);
    const err = validateTransferAmount(raw, metrics.netUSD, state.currency);
    if (err) {
      setError(err);
      setSuccessMsg(null);
      return;
    }
    const cfg = FX_RATES[state.currency] || FX_RATES.USD;
    const usdEquivalent = raw / cfg.rate;
    onExecuteTransfer(usdEquivalent, rail);
    setError(null);
    setSuccessMsg(
      `Transferred ${cfg.symbol}${raw.toLocaleString('en-US')} via ${rail}.`,
    );
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/45 dark:bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="transfer-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FAF8F5] dark:bg-[#101014] border border-slate-900/14 dark:border-white/15 rounded-[26px] max-w-md w-full p-6 space-y-4 shadow-[0_24px_64px_-20px_rgba(15,23,42,0.28)] dark:shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-mono-ledger text-emerald-700 dark:text-emerald-300">
              Bank Account •••• 2644
            </p>
            <h2 id="transfer-modal-title" className="font-display text-lg font-bold text-[#121318] dark:text-white">
              Instant Creator Payout
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transfer modal"
            className="w-10 h-10 rounded-full bg-slate-900/[0.08] hover:bg-slate-900/[0.14] text-[#121318] dark:bg-white/10 dark:hover:bg-white/20 flex items-center justify-center dark:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="card-balance rounded-[18px] p-4 flex items-center justify-between">
          <div>
            <span className="text-xs text-white/85">Available Net Take-Home</span>
            <div className="dot-numeral text-2xl text-white mt-0.5">
              {formatMoney(metrics.netUSD, state.currency, state.privacyMasked, 2)}
            </div>
          </div>
          <span className="text-xs font-mono-ledger px-2.5 py-1 rounded-full bg-black/30 text-white">
            Instant
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
          <div>
            <label
              htmlFor="transfer-amount-input"
              className="block text-xs text-slate-700 dark:text-zinc-300 mb-1.5 font-medium"
            >
              Transfer Amount ({state.currency})
            </label>
            <input
              id="transfer-amount-input"
              type="number"
              min={1}
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#070709] border border-slate-900/15 dark:border-white/15 dot-numeral text-base text-[#121318] dark:text-white focus-visible:outline-2 focus-visible:outline-[#FF1E7A]"
            />
          </div>

          <div>
            <label
              htmlFor="transfer-rail-select"
              className="block text-xs text-slate-700 dark:text-zinc-300 mb-1.5 font-medium"
            >
              Destination Rail
            </label>
            <div className="relative">
              <select
                id="transfer-rail-select"
                value={rail}
                onChange={(e) => setRail(e.target.value)}
                className="w-full appearance-none pl-3.5 pr-9 py-2.5 rounded-xl bg-white dark:bg-[#070709] border border-slate-900/15 dark:border-white/15 text-xs text-[#121318] dark:text-white focus-visible:outline-2 focus-visible:outline-[#FF1E7A] cursor-pointer"
              >
                <option value="ACH Instant Checking •••• 2644">
                  ACH Instant Checking •••• 2644
                </option>
                <option value="Paystack Instant (GHS / NGN Mobile & Bank)">
                  Paystack Instant (GHS / NGN Mobile &amp; Bank)
                </option>
                <option value="SEPA Instant EUR Settlement">
                  SEPA Instant EUR Settlement
                </option>
              </select>
              <ChevronDown
                className="w-4 h-4 text-slate-500 dark:text-zinc-300 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs text-rose-700 bg-rose-500/10 border border-rose-500/30 dark:text-rose-200 dark:bg-rose-500/15 dark:border-rose-400/30 rounded-xl px-3 py-2"
            >
              {error}
            </p>
          )}
          {successMsg && (
            <p
              role="status"
              className="text-xs text-emerald-800 bg-emerald-500/12 border border-emerald-600/30 dark:text-emerald-200 dark:bg-emerald-500/15 dark:border-emerald-400/30 rounded-xl px-3 py-2"
            >
              {successMsg}
            </p>
          )}

          <button
            type="submit"
            className="w-full py-3 rounded-full bg-[#121318] text-[#F8FAFC] hover:bg-[#1E222D] dark:bg-white dark:text-[#070709] font-semibold text-xs dark:hover:bg-zinc-200 transition-colors min-h-[44px] cursor-pointer active:scale-[0.98]"
          >
            Execute Instant Transfer
          </button>
        </form>
      </div>
    </div>
  );
}

interface DrawerModalProps {
  mode: 'deal' | 'tax' | null;
  state: JutesState;
  metrics: ComputedMetrics;
  onChangeMode: (mode: 'deal' | 'tax') => void;
  onClose: () => void;
  onCreateDeal: (input: {
    brand: string;
    amountUSD: number;
    stage: DealStage;
    terms: PaymentTerms;
    channel: ChannelName;
    payoutDate: string;
  }) => void;
  onSetTaxPct: (val: number) => void;
  onSetMgrPct: (val: number) => void;
}

export function DrawerModal({
  mode,
  state,
  metrics,
  onChangeMode,
  onClose,
  onCreateDeal,
  onSetTaxPct,
  onSetMgrPct,
}: DrawerModalProps) {
  const { theme } = useTheme();
  const trackRemainder =
    theme === 'dark' ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)';

  const [brand, setBrand] = useState('');
  const [amount, setAmount] = useState('7500');
  const [stage, setStage] = useState<DealStage>('invoiced');
  const [terms, setTerms] = useState<PaymentTerms>('Net 30');
  const [channel, setChannel] = useState<ChannelName>('YouTube');
  const [payoutDate, setPayoutDate] = useState('2026-07-18');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!mode) return;
    setFormError(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, onClose]);

  if (!mode) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmt = Number(amount);
    const err = validateNewDealInput({ brand, amountUSD: numericAmt, payoutDate });
    if (err) {
      setFormError(err);
      return;
    }
    onCreateDeal({
      brand: brand.trim(),
      amountUSD: numericAmt,
      stage,
      terms,
      channel,
      payoutDate,
    });
    setBrand('');
    setAmount('7500');
    setFormError(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/45 dark:bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'deal' ? 'Add New Brand Deal' : 'Tax and Split Vault'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FAF8F5] dark:bg-[#101014] border border-slate-900/14 dark:border-white/15 rounded-[26px] max-w-lg w-full p-6 space-y-5 shadow-[0_24px_64px_-20px_rgba(15,23,42,0.28)] dark:shadow-2xl max-h-[90vh] overflow-y-auto jutes-scroll">
        <div className="flex items-center justify-between border-b border-slate-900/10 dark:border-white/10 pb-3 gap-2">
          <div className="flex items-center gap-1.5 bg-slate-900/[0.06] dark:bg-white/[0.05] p-1 rounded-full">
            <button
              type="button"
              onClick={() => onChangeMode('deal')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold min-h-[36px] whitespace-nowrap cursor-pointer ${
                mode === 'deal'
                  ? 'bg-[#121318] text-[#F8FAFC] dark:bg-white dark:text-[#070709]'
                  : 'text-slate-700 hover:text-[#121318] dark:text-zinc-300 dark:hover:text-white'
              }`}
            >
              New Brand Deal
            </button>
            <button
              type="button"
              onClick={() => onChangeMode('tax')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold min-h-[36px] whitespace-nowrap cursor-pointer ${
                mode === 'tax'
                  ? 'bg-[#121318] text-[#F8FAFC] dark:bg-white dark:text-[#070709]'
                  : 'text-slate-700 hover:text-[#121318] dark:text-zinc-300 dark:hover:text-white'
              }`}
            >
              Tax &amp; Split Vault
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="w-10 h-10 rounded-full bg-slate-900/[0.08] hover:bg-slate-900/[0.14] text-[#121318] dark:bg-white/10 dark:hover:bg-white/20 flex items-center justify-center dark:text-white shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {mode === 'deal' ? (
          <form onSubmit={handleCreate} className="space-y-4" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="deal-brand-input"
                  className="block text-xs text-slate-700 dark:text-zinc-300 mb-1.5 font-medium"
                >
                  Brand Sponsor
                </label>
                <input
                  id="deal-brand-input"
                  type="text"
                  placeholder="e.g. Nike Running"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#070709] border border-slate-900/15 dark:border-white/15 text-xs text-[#121318] dark:text-white focus-visible:outline-2 focus-visible:outline-[#FF1E7A]"
                />
              </div>
              <div>
                <label
                  htmlFor="deal-amount-input"
                  className="block text-xs text-slate-700 dark:text-zinc-300 mb-1.5 font-medium"
                >
                  Gross Value (USD Base)
                </label>
                <input
                  id="deal-amount-input"
                  type="number"
                  min={100}
                  step={100}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#070709] border border-slate-900/15 dark:border-white/15 dot-numeral text-sm text-[#121318] dark:text-white focus-visible:outline-2 focus-visible:outline-[#FF1E7A]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label
                  htmlFor="new-deal-stage"
                  className="block text-xs text-slate-700 dark:text-zinc-300 mb-1.5 font-medium"
                >
                  Stage
                </label>
                <div className="relative">
                  <select
                    id="new-deal-stage"
                    value={stage}
                    onChange={(e) => setStage(e.target.value as DealStage)}
                    className="w-full appearance-none pl-3 pr-8 py-2.5 rounded-xl bg-white dark:bg-[#070709] border border-slate-900/15 dark:border-white/15 text-xs text-[#121318] dark:text-white cursor-pointer"
                  >
                    <option value="pitch">Pitch</option>
                    <option value="contract">Contract</option>
                    <option value="deliverable">Deliverable</option>
                    <option value="invoiced">Invoiced</option>
                    <option value="settled">Settled</option>
                  </select>
                  <ChevronDown
                    className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-300 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="new-deal-terms"
                  className="block text-xs text-slate-700 dark:text-zinc-300 mb-1.5 font-medium"
                >
                  Terms
                </label>
                <div className="relative">
                  <select
                    id="new-deal-terms"
                    value={terms}
                    onChange={(e) => setTerms(e.target.value as PaymentTerms)}
                    className="w-full appearance-none pl-3 pr-8 py-2.5 rounded-xl bg-white dark:bg-[#070709] border border-slate-900/15 dark:border-white/15 text-xs text-[#121318] dark:text-white cursor-pointer"
                  >
                    <option value="Net 15">Net 15</option>
                    <option value="Net 30">Net 30</option>
                    <option value="Net 60">Net 60</option>
                  </select>
                  <ChevronDown
                    className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-300 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="new-deal-channel"
                  className="block text-xs text-slate-700 dark:text-zinc-300 mb-1.5 font-medium"
                >
                  Channel
                </label>
                <div className="relative">
                  <select
                    id="new-deal-channel"
                    value={channel}
                    onChange={(e) => setChannel(e.target.value as ChannelName)}
                    className="w-full appearance-none pl-3 pr-8 py-2.5 rounded-xl bg-white dark:bg-[#070709] border border-slate-900/15 dark:border-white/15 text-xs text-[#121318] dark:text-white cursor-pointer"
                  >
                    <option value="YouTube">YouTube</option>
                    <option value="TikTok">TikTok</option>
                    <option value="Instagram">Instagram</option>
                  </select>
                  <ChevronDown
                    className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-300 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="deal-date-input"
                className="block text-xs text-slate-700 dark:text-zinc-300 mb-1.5 font-medium"
              >
                Expected Settlement Date
              </label>
              <input
                id="deal-date-input"
                type="date"
                value={payoutDate}
                onChange={(e) => setPayoutDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#070709] border border-slate-900/15 dark:border-white/15 text-xs text-[#121318] dark:text-white [color-scheme:light] dark:[color-scheme:dark]"
              />
            </div>

            {formError && (
              <p
                role="alert"
                className="text-xs text-rose-700 bg-rose-500/10 border border-rose-500/30 dark:text-rose-200 dark:bg-rose-500/15 dark:border-rose-400/30 rounded-xl px-3 py-2"
              >
                {formError}
              </p>
            )}

            <button
              type="submit"
              className="w-full py-3 rounded-full bg-[#121318] text-[#F8FAFC] hover:bg-[#1E222D] dark:bg-white dark:text-[#070709] font-semibold text-xs dark:hover:bg-zinc-200 transition-colors min-h-[44px] cursor-pointer active:scale-[0.98]"
            >
              Add Deal to Pipeline
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="card-balance rounded-[18px] p-4">
                <span className="text-xs text-white/85">Tax Reserve ({state.taxPct}%)</span>
                <div className="dot-numeral text-xl text-white mt-1">
                  {formatMoney(metrics.taxUSD, state.currency, state.privacyMasked, 2)}
                </div>
              </div>
              <div className="card-upcoming rounded-[18px] p-4">
                <span className="text-xs text-white/85">Manager Split ({state.mgrPct}%)</span>
                <div className="dot-numeral text-xl text-white mt-1">
                  {formatMoney(metrics.mgrUSD, state.currency, state.privacyMasked, 2)}
                </div>
              </div>
            </div>

            <div className="space-y-4 bg-white/80 dark:bg-[#070709] border border-slate-900/10 dark:border-white/10 rounded-[18px] p-4">
              <div>
                <div className="flex justify-between text-xs mb-2">
                  <label htmlFor="drawer-tax-slider" className="text-slate-700 dark:text-zinc-300 font-medium">
                    Tax Reserve % (0% – 40%)
                  </label>
                  <span className="dot-numeral text-sm text-pink-700 dark:text-[#FF4D94]">{state.taxPct}%</span>
                </div>
                <input
                  id="drawer-tax-slider"
                  type="range"
                  min={0}
                  max={40}
                  value={state.taxPct}
                  onChange={(e) => onSetTaxPct(Number(e.target.value))}
                  style={{
                    background: `linear-gradient(90deg, #9333EA 0%, #FF1E7A ${(state.taxPct / 40) * 100}%, ${trackRemainder} ${(state.taxPct / 40) * 100}%)`,
                  }}
                  className="w-full jutes-range"
                />
                <div className="flex gap-2 mt-2.5">
                  {[15, 25, 30].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => onSetTaxPct(preset)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono-ledger min-h-[36px] cursor-pointer ${
                        state.taxPct === preset
                          ? 'bg-[#121318] text-[#F8FAFC] dark:bg-white dark:text-[#070709] font-semibold'
                          : 'bg-slate-900/[0.06] hover:bg-slate-900/[0.12] text-slate-800 dark:bg-white/10 dark:hover:bg-white/20 dark:text-zinc-200'
                      }`}
                    >
                      {preset}%
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-900/10 dark:border-white/10">
                <div className="flex justify-between text-xs mb-2">
                  <label htmlFor="drawer-mgr-slider" className="text-slate-700 dark:text-zinc-300 font-medium">
                    Manager Commission % (0% – 25%)
                  </label>
                  <span className="dot-numeral text-sm text-blue-700 dark:text-[#60A5FA]">{state.mgrPct}%</span>
                </div>
                <input
                  id="drawer-mgr-slider"
                  type="range"
                  min={0}
                  max={25}
                  value={state.mgrPct}
                  onChange={(e) => onSetMgrPct(Number(e.target.value))}
                  style={{
                    background: `linear-gradient(90deg, #1D4ED8 0%, #9333EA ${(state.mgrPct / 25) * 100}%, ${trackRemainder} ${(state.mgrPct / 25) * 100}%)`,
                  }}
                  className="w-full jutes-range"
                />
                <div className="flex gap-2 mt-2.5">
                  {[0, 10, 15].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => onSetMgrPct(preset)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono-ledger min-h-[36px] cursor-pointer ${
                        state.mgrPct === preset
                          ? 'bg-[#121318] text-[#F8FAFC] dark:bg-white dark:text-[#070709] font-semibold'
                          : 'bg-slate-900/[0.06] hover:bg-slate-900/[0.12] text-slate-800 dark:bg-white/10 dark:hover:bg-white/20 dark:text-zinc-200'
                      }`}
                    >
                      {preset}%
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface PlatformsModalProps {
  open: boolean;
  state: JutesState;
  onClose: () => void;
  onTogglePlatform: (channel: ChannelName) => void;
}

export function PlatformsModal({
  open,
  state,
  onClose,
  onTogglePlatform,
}: PlatformsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const connectedCount = state.platforms.filter((p) => p.connected).length;

  return (
    <div
      className="fixed inset-0 bg-slate-900/45 dark:bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="platforms-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FAF8F5] dark:bg-[#101014] border border-slate-900/14 dark:border-white/15 rounded-[26px] max-w-sm w-full p-6 space-y-4 shadow-[0_24px_64px_-20px_rgba(15,23,42,0.28)] dark:shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 id="platforms-modal-title" className="font-display text-base font-bold text-[#121318] dark:text-white">
            Connected Channels
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close connected channels modal"
            className="w-10 h-10 rounded-full bg-slate-900/[0.08] hover:bg-slate-900/[0.14] text-[#121318] dark:bg-white/10 dark:hover:bg-white/20 flex items-center justify-center dark:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          {state.platforms.map((platform) => {
            const disableDisconnect = platform.connected && connectedCount <= 1;
            return (
              <button
                key={platform.name}
                type="button"
                disabled={disableDisconnect}
                onClick={() => onTogglePlatform(platform.name)}
                aria-pressed={platform.connected}
                className="w-full p-3.5 rounded-[16px] bg-white/80 dark:bg-[#070709] border border-slate-900/10 hover:border-slate-900/25 dark:border-white/10 dark:hover:border-white/25 disabled:opacity-60 flex items-center justify-between text-left min-h-[56px] cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <PlatformGlyph channel={platform.name} className="w-4 h-4" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#121318] dark:text-white">{platform.name}</div>
                    <div className="text-xs text-slate-500 dark:text-zinc-400">
                      {platform.followers} · {platform.delta}
                    </div>
                  </div>
                </div>
                <span
                  className={`text-xs font-mono-ledger shrink-0 ${
                    platform.connected
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-slate-500 dark:text-zinc-400'
                  }`}
                >
                  {platform.connected ? 'Connected' : 'Connect'}
                </span>
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-slate-500 dark:text-zinc-500">
          At least one social platform remains connected for attribution telemetry.
        </p>
      </div>
    </div>
  );
}
