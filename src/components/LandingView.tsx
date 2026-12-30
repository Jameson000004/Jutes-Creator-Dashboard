import { JutesState, ViewMode } from '../types/jutes';
import { ComputedMetrics, formatMoney, splitMoneyParts } from '../utils/ledger';
import { useTheme } from '../context/ThemeContext';
import { HoverGlowCard } from './HoverGlowCard';

interface LandingViewProps {
  state: JutesState;
  metrics: ComputedMetrics;
  onSwitchView: (view: ViewMode) => void;
  onSetTaxPct: (val: number) => void;
  onSetMgrPct: (val: number) => void;
  onOpenAuth?: () => void;
  onOpenOnboarding?: () => void;
  isAuthenticated?: boolean;
}

export function LandingView({
  state,
  metrics,
  onSwitchView,
  onSetTaxPct,
  onSetMgrPct,
  onOpenAuth,
  onOpenOnboarding,
  isAuthenticated = false,
}: LandingViewProps) {
  const { theme } = useTheme();
  const trackRemainder =
    theme === 'dark' ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)';
  const taxFillPct = (state.taxPct / 40) * 100;
  const mgrFillPct = (state.mgrPct / 25) * 100;
  const balanceParts = splitMoneyParts(
    metrics.activeBalanceUSD,
    state.currency,
    state.privacyMasked,
    2,
  );

  return (
    <div className="max-w-[1260px] mx-auto px-4 sm:px-6 pt-8 pb-20 space-y-16">
      {/* Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        <div className="lg:col-span-6 space-y-5">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/Jutes_icon_c77e3998.jpeg"
              alt="Jutes app icon"
              className="w-11 h-11 rounded-[12px] border border-slate-900/10 dark:border-white/15 object-cover shadow-md"
              referrerPolicy="no-referrer"
            />
            <span className="text-xs font-mono-ledger text-slate-600 dark:text-zinc-200">
              Creator Financial Operating System
            </span>
          </div>

          <h1
            className="font-display font-bold leading-[1.02] tracking-tight text-slate-900 dark:text-white [text-wrap:balance]"
            style={{ fontSize: 'clamp(2.25rem, 4.6vw, 3.6rem)' }}
          >
            Brand deals, tax vaults, and payouts in one crisp frame.
          </h1>

          <p className="text-sm sm:text-base text-slate-600 dark:text-zinc-200/95 leading-relaxed max-w-xl">
            Jutes connects your YouTube, TikTok, and Instagram sponsorships directly to automated
            tax reserves, manager commission splits, and multi-currency payouts.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {onOpenAuth && !isAuthenticated ? (
              <>
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="jutes-cta-gradient px-6 py-3.5 rounded-full text-white font-semibold text-sm min-h-[46px] whitespace-nowrap cursor-pointer"
                >
                  Enter Workspace →
                </button>
                {onOpenOnboarding && (
                  <button
                    type="button"
                    onClick={onOpenOnboarding}
                    className="px-6 py-3.5 rounded-full jutes-glass text-slate-900 dark:text-white font-semibold text-sm hover:border-slate-900/25 dark:hover:border-white/30 transition-all active:scale-[0.97] min-h-[46px] whitespace-nowrap cursor-pointer"
                  >
                    Preview Onboarding
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onSwitchView('app')}
                  className="px-6 py-3.5 rounded-full bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-[#070709] dark:hover:bg-zinc-200 font-semibold text-sm transition-all active:scale-[0.97] min-h-[46px] whitespace-nowrap cursor-pointer"
                >
                  Open App Workspace
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchView('studio')}
                  className="px-6 py-3.5 rounded-full jutes-glass text-slate-900 dark:text-white font-semibold text-sm hover:border-slate-900/25 dark:hover:border-white/30 transition-all active:scale-[0.97] min-h-[46px] whitespace-nowrap cursor-pointer"
                >
                  Explore Deal Studio
                </button>
              </>
            )}
          </div>
        </div>

        {/* Synchronized Live Preview Card — stays luminous gradient with white text */}
        <div className="lg:col-span-6">
          <HoverGlowCard className="card-balance rounded-[28px] p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between relative z-20">
              <span className="text-xs font-mono-ledger text-white/85">
                Live Workspace Telemetry
              </span>
              <span className="px-3 py-1 rounded-full bg-black/25 text-xs font-mono-ledger text-white">
                {state.timeframe}
              </span>
            </div>

            <div className="relative z-20">
              <span className="text-xs text-white/80">Total Creator Balance</span>
              <div className="dot-numeral text-4xl sm:text-5xl text-white mt-1.5 leading-none">
                <span>
                  {balanceParts.symbol}
                  {balanceParts.whole}
                </span>
                {balanceParts.frac && (
                  <span className="text-[0.6em] text-white/75">{balanceParts.frac}</span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 relative z-20 pt-4 border-t border-white/20">
              <div>
                <span className="text-xs text-white/75">Forecasted Pipeline</span>
                <div className="dot-numeral text-xl sm:text-2xl text-white mt-1">
                  {formatMoney(
                    metrics.forecastTotalUSD,
                    state.currency,
                    state.privacyMasked,
                    0,
                  )}
                </div>
              </div>
              <div>
                <span className="text-xs text-white/75">Net Take-Home</span>
                <div className="dot-numeral text-xl sm:text-2xl text-emerald-200 mt-1">
                  {formatMoney(metrics.netUSD, state.currency, state.privacyMasked, 2)}
                </div>
              </div>
            </div>
          </HoverGlowCard>
        </div>
      </section>

      {/* Interactive Tax & Agent Split Simulator */}
      <section className="jutes-glass rounded-[28px] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 border-b border-slate-900/12 dark:border-white/15 pb-4">
          <div>
            <p className="text-xs font-mono-ledger text-pink-700 dark:text-[#FF6AA8]">
              Interactive Split Engine
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1">
              Simulate Tax &amp; Agent Splits Live
            </h2>
          </div>
          <span className="text-xs font-mono-ledger text-slate-600 dark:text-zinc-200">
            Synced across Workspace and Invoice Studio
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div>
              <div className="flex items-center justify-between text-xs sm:text-sm mb-2.5">
                <label
                  htmlFor="landing-tax-slider"
                  className="text-slate-700 dark:text-zinc-200 font-medium"
                >
                  Tax Reserve Withholding (0% – 40%)
                </label>
                <span className="dot-numeral text-base text-pink-700 dark:text-[#FF4D94]">
                  {state.taxPct}%
                </span>
              </div>
              <input
                id="landing-tax-slider"
                type="range"
                min={0}
                max={40}
                value={state.taxPct}
                onChange={(e) => onSetTaxPct(Number(e.target.value))}
                className="w-full jutes-range"
                style={{
                  background: `linear-gradient(90deg, #FF1E7A 0%, #9333EA ${taxFillPct}%, ${trackRemainder} ${taxFillPct}%)`,
                }}
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs sm:text-sm mb-2.5">
                <label
                  htmlFor="landing-mgr-slider"
                  className="text-slate-700 dark:text-zinc-200 font-medium"
                >
                  Manager / Agent Commission (0% – 25%)
                </label>
                <span className="dot-numeral text-base text-blue-700 dark:text-[#60A5FA]">
                  {state.mgrPct}%
                </span>
              </div>
              <input
                id="landing-mgr-slider"
                type="range"
                min={0}
                max={25}
                value={state.mgrPct}
                onChange={(e) => onSetMgrPct(Number(e.target.value))}
                className="w-full jutes-range"
                style={{
                  background: `linear-gradient(90deg, #2563EB 0%, #9333EA ${mgrFillPct}%, ${trackRemainder} ${mgrFillPct}%)`,
                }}
              />
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-slate-900/[0.04] dark:bg-[#070709] border border-slate-900/10 dark:border-white/10 rounded-[18px] p-4">
              <span className="text-xs text-slate-600 dark:text-zinc-400">Tax Vault</span>
              <div className="dot-numeral text-xl text-pink-700 dark:text-[#FF4D94] mt-1">
                {formatMoney(metrics.taxUSD, state.currency, state.privacyMasked, 2)}
              </div>
            </div>
            <div className="bg-slate-900/[0.04] dark:bg-[#070709] border border-slate-900/10 dark:border-white/10 rounded-[18px] p-4">
              <span className="text-xs text-slate-600 dark:text-zinc-400">Manager Split</span>
              <div className="dot-numeral text-xl text-blue-700 dark:text-[#60A5FA] mt-1">
                {formatMoney(metrics.mgrUSD, state.currency, state.privacyMasked, 2)}
              </div>
            </div>
            <div className="card-upcoming rounded-[18px] p-4">
              <span className="text-xs text-white/85">Net Take-Home</span>
              <div
                data-testid="landing-sim-net"
                className="dot-numeral text-xl text-white mt-1"
              >
                {formatMoney(metrics.netUSD, state.currency, state.privacyMasked, 2)}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Editorial Footer */}
      <footer className="border-t border-slate-900/12 dark:border-white/15 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-600 dark:text-zinc-200">
        <div className="flex items-center gap-2.5">
          <img
            src="/assets/aistudio/Jutes_icon_c77e3998.jpeg"
            alt="Jutes"
            className="w-5 h-5 rounded-[6px] object-cover"
            referrerPolicy="no-referrer"
          />
          <span className="font-display font-bold text-slate-900 dark:text-white text-sm">
            Jutes
          </span>
          <span aria-hidden="true">·</span>
          <span>Creator Financial Operating System</span>
        </div>
        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={() => onSwitchView('app')}
            className="hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
          >
            Workspace
          </button>
          <button
            type="button"
            onClick={() => onSwitchView('studio')}
            className="hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
          >
            Deal Studio
          </button>
          <button
            type="button"
            onClick={() => onSwitchView('attribution')}
            className="hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
          >
            Attribution
          </button>
        </div>
      </footer>
    </div>
  );
}
