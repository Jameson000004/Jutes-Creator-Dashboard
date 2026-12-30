import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Loader2,
  Moon,
  Plus,
  ShieldCheck,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { CurrencyCode, FX_RATES } from '../types/jutes';
import {
  OnboardingData,
  OnboardingPlatforms,
  OnboardingStep,
  computeOnboardingTakeHomePct,
} from '../utils/auth';
import { PlatformGlyph } from './BrandIcons';
import { AmbientGlassMotion } from './AmbientGlassMotion';

interface OnboardingViewProps {
  onFinishOnboarding: (data: OnboardingData) => void;
}

const STEP_META: Array<{ id: OnboardingStep; code: string; label: string }> = [
  { id: 1, code: 'Step 01', label: 'Profile' },
  { id: 2, code: 'Step 02', label: 'Sync Channels' },
  { id: 3, code: 'Step 03', label: 'Split Rules' },
  { id: 4, code: 'Step 04', label: 'Payout Setup' },
];

const CURRENCY_OPTIONS: Array<{
  code: CurrencyCode;
  name: string;
  symbol: string;
  rail: string;
}> = [
  { code: 'USD', name: 'US Dollar', symbol: '$', rail: 'ACH / Wire · Stripe Connect' },
  { code: 'GHS', name: 'Ghanaian Cedi', symbol: 'GH₵', rail: 'Paystack Mobile Money & Bank' },
  { code: 'EUR', name: 'Euro', symbol: '€', rail: 'SEPA Instant Payouts' },
];

export function OnboardingView({ onFinishOnboarding }: OnboardingViewProps) {
  const {
    user,
    authMode,
    onboardingStep,
    slideDirection,
    onboardingData,
    setOnboardingStep,
    updateUserProfile,
    setOnboardingPlatform,
    updateOnboardingData,
    completeOnboarding,
    navigate,
  } = useAuth();

  const { theme, toggleTheme } = useTheme();
  const trackRemainder =
    theme === 'dark' ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)';

  const [draftName, setDraftName] = useState(user?.name ?? 'Jackson Digital');
  const [draftEmail, setDraftEmail] = useState(user?.email ?? 'new@jacksondigital.co');
  const [connectingPlatform, setConnectingPlatform] = useState<
    keyof OnboardingPlatforms | null
  >(null);
  const [connectingBank, setConnectingBank] = useState(false);

  const ctaRef = useRef<HTMLButtonElement>(null);

  const splitStats = computeOnboardingTakeHomePct(
    onboardingData.taxReservePct,
    onboardingData.managerSplitPct,
  );
  const fx = FX_RATES[onboardingData.defaultCurrency];

  const handleMagneticMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'touch') return;
    if (
      document.documentElement.dataset.motion === 'reduced' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const btn = ctaRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const dx = ((e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2)) * 4;
    const dy = ((e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2)) * 3;
    btn.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
  };

  const handleMagneticLeave = () => {
    const btn = ctaRef.current;
    if (!btn) return;
    btn.style.transform = 'translate(0px, 0px)';
  };

  const handleTogglePlatform = (platform: keyof OnboardingPlatforms) => {
    const currentlyConnected = onboardingData.platforms[platform];
    if (currentlyConnected) {
      setOnboardingPlatform(platform, false);
      return;
    }
    setConnectingPlatform(platform);
    window.setTimeout(() => {
      setOnboardingPlatform(platform, true);
      setConnectingPlatform(null);
    }, 680);
  };

  const handleConnectBank = () => {
    if (onboardingData.payoutConnected) {
      updateOnboardingData({ payoutConnected: false });
      return;
    }
    setConnectingBank(true);
    window.setTimeout(() => {
      updateOnboardingData({
        payoutConnected: true,
        payoutRailLabel:
          onboardingData.defaultCurrency === 'GHS'
            ? 'MTN MoMo / Bank •••• 2644'
            : onboardingData.defaultCurrency === 'EUR'
              ? 'SEPA IBAN •••• 2644'
              : 'Bank Account •••• 2644',
      });
      setConnectingBank(false);
    }, 760);
  };

  const handleBack = () => {
    if (onboardingStep === 1) {
      navigate('auth', { direction: 'back' });
      return;
    }
    setOnboardingStep((onboardingStep - 1) as OnboardingStep, 'back');
  };

  const commitDraftProfile = () => {
    const cleanName = draftName.trim();
    if (!cleanName) return;
    if (cleanName !== user?.name || (authMode !== 'firebase' && draftEmail.trim() !== user?.email)) {
      void updateUserProfile({
        name: cleanName,
        ...(authMode !== 'firebase' ? { email: draftEmail.trim() } : {}),
      });
    }
  };

  const handleNext = () => {
    if (onboardingStep === 1) {
      commitDraftProfile();
    }
    if (onboardingStep < 4) {
      setOnboardingStep((onboardingStep + 1) as OnboardingStep, 'forward');
      return;
    }
    commitDraftProfile();
    completeOnboarding(onFinishOnboarding);
  };

  const handleSkip = () => {
    commitDraftProfile();
    completeOnboarding(onFinishOnboarding);
  };

  const progressPct = (onboardingStep / 4) * 100;
  const animClass = slideDirection === 'back' ? 'jutes-slide-back' : 'jutes-slide-forward';

  const sampleGrossUSD = 10000;
  const sampleGross = sampleGrossUSD * fx.rate;
  const sampleTax = sampleGross * (splitStats.taxPct / 100);
  const sampleMgr = sampleGross * (splitStats.mgrPct / 100);
  const sampleNet = Math.max(0, sampleGross - sampleTax - sampleMgr);

  const fmtSample = (val: number) =>
    `${fx.symbol}${val.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;

  const primaryCtaLabel =
    onboardingStep === 1
      ? 'Continue to Sync Channels'
      : onboardingStep === 2
        ? 'Continue to Payout Setup'
        : onboardingStep === 3
          ? 'Continue to Bank Setup'
          : 'Launch Workspace';

  return (
    <div className="min-h-screen jutes-auth-backdrop text-[#121318] dark:text-[#F8FAFC] flex flex-col selection:bg-[#FF1E7A] selection:text-white transition-colors duration-300">
      <AmbientGlassMotion />
      {/* Subtle Top Header */}
      <header className="w-full max-w-[1160px] mx-auto px-4 sm:px-6 pt-4 sm:pt-6 pb-2 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('landing', { direction: 'back' })}
          className="flex items-center gap-2.5 px-2 py-1 rounded-full hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
        >
          <img
            src="/assets/aistudio/Jutes_icon_c77e3998.jpeg"
            alt="Jutes icon"
            className="w-7 h-7 rounded-[8px] object-cover border border-slate-900/15 dark:border-white/20 shrink-0"
            referrerPolicy="no-referrer"
          />
          <span className="font-display font-bold text-base text-[#121318] dark:text-white">Jutes</span>
          <span className="text-slate-400 dark:text-zinc-400 text-sm">/</span>
          <span className="text-xs sm:text-sm text-slate-700 dark:text-zinc-200 font-medium">Onboarding</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            className="w-9 h-9 rounded-full bg-white/75 hover:bg-white dark:bg-white/[0.07] dark:hover:bg-white/[0.14] border border-slate-900/12 dark:border-white/12 flex items-center justify-center text-slate-700 dark:text-zinc-200 transition-colors cursor-pointer active:scale-[0.95]"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
          <span className="text-xs font-mono-ledger text-slate-700 dark:text-zinc-200 px-3 py-1.5 rounded-full bg-white/75 dark:bg-white/[0.06] border border-slate-900/12 dark:border-white/12">
            0{onboardingStep} / 04
          </span>
        </div>
      </header>

      {/* Main Onboarding Frame */}
      <main className="flex-1 w-full max-w-[1040px] mx-auto px-4 sm:px-6 py-4 sm:py-6 flex flex-col justify-between gap-6">
        {/* Top 4-Card Stepper Progress Bar */}
        <section aria-label="Onboarding progress" className="space-y-3">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 md:gap-1.5">
            {STEP_META.map((step, index) => {
              const isActive = onboardingStep === step.id;
              const isDone = onboardingStep > step.id;
              const chevronClass =
                index === 0 ? 'stepper-chevron-first' : 'stepper-chevron';
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() =>
                    setOnboardingStep(
                      step.id,
                      step.id < onboardingStep ? 'back' : 'forward',
                    )
                  }
                  aria-current={isActive ? 'step' : undefined}
                  className={`${chevronClass} relative text-left px-4 md:px-6 py-3 rounded-[14px] md:rounded-[10px] min-h-[58px] transition-all duration-250 cursor-pointer border active:scale-[0.98] ${
                    isActive
                      ? 'bg-gradient-to-br from-[#FF1E7A]/14 via-[#9333EA]/12 to-[#1D4ED8]/14 dark:from-[#FF1E7A]/22 dark:via-[#9333EA]/20 dark:to-[#1D4ED8]/24 border-[#9333EA]/55 dark:border-[#A855F7]/70 shadow-[0_8px_28px_-12px_rgba(147,51,234,0.45)] dark:shadow-[0_0_26px_-8px_rgba(147,51,234,0.75)]'
                      : isDone
                        ? 'bg-white/75 dark:bg-white/[0.07] border-slate-900/15 dark:border-white/18 hover:bg-white dark:hover:bg-white/[0.11]'
                        : 'bg-white/55 dark:bg-[#101016]/72 border-slate-900/10 dark:border-white/10 hover:border-slate-900/22 dark:hover:border-white/22'
                  }`}
                >
                  <div className="text-[11px] font-mono-ledger text-slate-600 dark:text-zinc-300 flex items-center justify-between gap-1">
                    <span>{step.code}</span>
                    {isDone && (
                      <Check
                        className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0"
                        aria-label="completed"
                      />
                    )}
                    {isActive && (
                      <span className="text-[10px] text-pink-700 dark:text-[#FF7EB3] font-semibold">
                        • Active
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-xs sm:text-[13px] font-semibold mt-0.5 truncate ${
                      isActive
                        ? 'text-[#121318] dark:text-white'
                        : isDone
                          ? 'text-slate-800 dark:text-zinc-100'
                          : 'text-slate-600 dark:text-zinc-300'
                    }`}
                  >
                    {step.label}
                    {isDone ? ' ✓' : ''}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Illuminated Neon Connector Track */}
          <div className="w-full h-1.5 rounded-full bg-slate-900/10 dark:bg-white/[0.09] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${progressPct}%`,
                transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
                background: 'linear-gradient(90deg, #FF1E7A 0%, #9333EA 52%, #38BDF8 100%)',
                boxShadow: '0 0 18px rgba(147, 51, 234, 0.85)',
              }}
            />
          </div>
        </section>

        {/* Animated Step Body */}
        <div key={`step-${onboardingStep}`} className={`${animClass} flex-1 flex flex-col justify-center`}>
          {onboardingStep === 1 && (
            <section className="space-y-6">
              <div className="text-center max-w-xl mx-auto space-y-2">
                <h1
                  className="font-display font-bold text-[#121318] dark:text-[#F8FAFC] tracking-tight leading-[1.06]"
                  style={{ fontSize: 'clamp(1.85rem, 3.6vw, 2.65rem)' }}
                >
                  Set Up Your Creator Profile
                </h1>
                <p className="text-sm text-slate-600 dark:text-zinc-200/90">
                  Confirm how Jutes labels invoices, tax vaults, and default payout currency.
                </p>
              </div>

              <div className="jutes-auth-glass jutes-chromatic-frame rounded-[24px] p-5 sm:p-7 max-w-2xl mx-auto w-full space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 relative z-10">
                  <div>
                    <label
                      htmlFor="onb-name"
                      className="block text-xs font-medium text-slate-700 dark:text-zinc-200 mb-1.5"
                    >
                      Studio / Display Name
                    </label>
                    <div className="jutes-input-shell">
                      <input
                        id="onb-name"
                        type="text"
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                        onBlur={commitDraftProfile}
                        className="w-full bg-transparent px-4 py-3 text-sm text-[#121318] dark:text-white outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="onb-email"
                      className="block text-xs font-medium text-slate-700 dark:text-zinc-200 mb-1.5"
                    >
                      Primary Creator Email
                    </label>
                    <div className="jutes-input-shell">
                      <input
                        id="onb-email"
                        type="email"
                        value={authMode === 'firebase' ? user?.email ?? draftEmail : draftEmail}
                        readOnly={authMode === 'firebase'}
                        onChange={(e) => setDraftEmail(e.target.value)}
                        onBlur={commitDraftProfile}
                        className={`w-full bg-transparent px-4 py-3 text-sm outline-none ${
                          authMode === 'firebase'
                            ? 'text-slate-500 dark:text-zinc-300 cursor-not-allowed'
                            : 'text-[#121318] dark:text-white'
                        }`}
                      />
                    </div>
                  </div>
                </div>

                <div className="relative z-10">
                  <span className="block text-xs font-medium text-slate-700 dark:text-zinc-200 mb-2">
                    Default Reporting Currency
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {CURRENCY_OPTIONS.map((opt) => {
                      const active = onboardingData.defaultCurrency === opt.code;
                      return (
                        <button
                          key={opt.code}
                          type="button"
                          onClick={() => updateOnboardingData({ defaultCurrency: opt.code })}
                          aria-pressed={active}
                          className={`text-left rounded-[16px] p-3.5 border transition-all cursor-pointer min-h-[72px] active:scale-[0.98] ${
                            active
                              ? 'bg-gradient-to-br from-[#FF1E7A]/12 via-[#9333EA]/12 to-[#1D4ED8]/14 dark:from-[#FF1E7A]/20 dark:via-[#9333EA]/18 dark:to-[#1D4ED8]/24 border-[#9333EA]/60 dark:border-[#A855F7]/80 shadow-[0_8px_24px_-12px_rgba(255,30,122,0.4)] dark:shadow-[0_0_24px_-10px_rgba(255,30,122,0.7)]'
                              : 'bg-slate-900/[0.03] dark:bg-[#07070A]/60 border-slate-900/12 dark:border-white/12 hover:border-slate-900/25 dark:hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono-ledger text-sm font-bold text-[#121318] dark:text-white">
                              {opt.code}
                            </span>
                            <span className="dot-numeral text-sm text-slate-700 dark:text-zinc-200">
                              {opt.symbol}
                            </span>
                          </div>
                          <div className="text-xs font-medium text-slate-700 dark:text-zinc-200 mt-1">
                            {opt.name}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 truncate">
                            {opt.rail}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>
          )}

          {onboardingStep === 2 && (
            <section className="space-y-6">
              <div className="text-center max-w-2xl mx-auto space-y-2">
                <h1
                  className="font-display font-bold text-[#121318] dark:text-[#F8FAFC] tracking-tight leading-[1.06]"
                  style={{ fontSize: 'clamp(1.85rem, 3.6vw, 2.75rem)' }}
                >
                  Sync Your Channels &amp; Splits
                </h1>
                <p className="text-sm text-slate-600 dark:text-zinc-200/90">
                  Connect your content platforms and automate default revenue reserves.
                </p>
              </div>

              {/* Two-Column Glass Layout matching references */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
                {/* Column A: Platform Telemetry */}
                <div className="jutes-auth-glass jutes-chromatic-frame rounded-[24px] p-5 sm:p-6 space-y-4">
                  <div className="relative z-10">
                    <h2 className="font-display text-lg font-bold text-[#121318] dark:text-[#F8FAFC]">
                      Platform Telemetry
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-zinc-300 mt-0.5">
                      Read-only audience stats synced directly to deal attribution.
                    </p>
                  </div>

                  <div className="relative z-10 space-y-3">
                    {/* YouTube row */}
                    <div
                      className={`rounded-[16px] px-4 py-3.5 border flex items-center justify-between gap-3 transition-colors ${
                        onboardingData.platforms.youtube
                          ? 'bg-emerald-500/[0.08] border-emerald-600/30 dark:bg-emerald-500/[0.09] dark:border-emerald-400/35'
                          : 'bg-slate-900/[0.03] border-slate-900/12 dark:bg-[#07070A]/60 dark:border-white/14'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PlatformGlyph channel="YouTube" />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#121318] dark:text-white truncate">
                            YouTube
                          </div>
                          <div className="text-xs text-slate-600 dark:text-zinc-200/90 truncate">
                            @jacksondigital · 1.2M subscribers
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleTogglePlatform('youtube')}
                        className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors bg-emerald-500/15 text-emerald-800 border border-emerald-600/30 hover:bg-emerald-500/25 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-400/35 dark:hover:bg-emerald-500/30"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {onboardingData.platforms.youtube ? 'Connected' : 'Reconnect'}
                        </span>
                      </button>
                    </div>

                    {/* TikTok interactive row */}
                    {onboardingData.platforms.tiktok ? (
                      <div className="rounded-[16px] px-4 py-3.5 bg-emerald-500/[0.08] border border-emerald-600/30 dark:bg-emerald-500/[0.09] dark:border-emerald-400/35 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <PlatformGlyph channel="TikTok" />
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#121318] dark:text-white truncate">
                              TikTok
                            </div>
                            <div className="text-xs text-slate-600 dark:text-zinc-200/90 truncate">
                              @jacksondigital · 804K followers
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleTogglePlatform('tiktok')}
                          className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-800 border border-emerald-600/30 hover:bg-emerald-500/25 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-400/35 dark:hover:bg-emerald-500/30 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Connected</span>
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={connectingPlatform === 'tiktok'}
                        onClick={() => handleTogglePlatform('tiktok')}
                        className="jutes-google-btn w-full min-h-[56px] rounded-[16px] px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer disabled:opacity-75"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <PlatformGlyph channel="TikTok" />
                          <span className="text-sm font-semibold text-[#121318] dark:text-white truncate">
                            {connectingPlatform === 'tiktok'
                              ? 'Connecting TikTok Account…'
                              : '+ Connect TikTok Account'}
                          </span>
                        </div>
                        {connectingPlatform === 'tiktok' ? (
                          <Loader2
                            className="w-4 h-4 text-blue-700 dark:text-[#80BAFF] animate-spin shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <Plus
                            className="w-4 h-4 text-slate-700 dark:text-zinc-200 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    )}

                    {/* Instagram interactive row */}
                    {onboardingData.platforms.instagram ? (
                      <div className="rounded-[16px] px-4 py-3.5 bg-emerald-500/[0.08] border border-emerald-600/30 dark:bg-emerald-500/[0.09] dark:border-emerald-400/35 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <PlatformGlyph channel="Instagram" />
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#121318] dark:text-white truncate">
                              Instagram
                            </div>
                            <div className="text-xs text-slate-600 dark:text-zinc-200/90 truncate">
                              @jacksondigital · 310K followers
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleTogglePlatform('instagram')}
                          className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-800 border border-emerald-600/30 hover:bg-emerald-500/25 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-400/35 dark:hover:bg-emerald-500/30 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Connected</span>
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={connectingPlatform === 'instagram'}
                        onClick={() => handleTogglePlatform('instagram')}
                        className="w-full min-h-[56px] rounded-[16px] px-4 py-3 bg-slate-900/[0.03] hover:bg-slate-900/[0.06] dark:bg-[#07070A]/60 dark:hover:bg-white/[0.08] border border-slate-900/12 dark:border-white/14 hover:border-[#FF1E7A]/55 dark:hover:border-[#FF1E7A]/60 flex items-center justify-between gap-3 text-left transition-all cursor-pointer disabled:opacity-75"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <PlatformGlyph channel="Instagram" />
                          <span className="text-sm font-semibold text-[#121318] dark:text-white truncate">
                            {connectingPlatform === 'instagram'
                              ? 'Connecting Instagram Account…'
                              : '+ Connect Instagram Account'}
                          </span>
                        </div>
                        {connectingPlatform === 'instagram' ? (
                          <Loader2
                            className="w-4 h-4 text-pink-700 dark:text-[#FF7EB3] animate-spin shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <Plus
                            className="w-4 h-4 text-slate-700 dark:text-zinc-200 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {/* Column B: Automated Revenue Splits */}
                <div className="jutes-auth-glass jutes-chromatic-frame rounded-[24px] p-5 sm:p-6 flex flex-col justify-between gap-5">
                  <div className="relative z-10 space-y-5">
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#121318] dark:text-[#F8FAFC]">
                        Automated Revenue Splits
                      </h2>
                      <p className="text-xs text-slate-600 dark:text-zinc-300 mt-0.5">
                        Every settled sponsorship automatically routes through these buckets.
                      </p>
                    </div>

                    {/* Tax Reserve Slider */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="onb-tax-slider"
                          className="text-xs sm:text-[13px] font-semibold text-slate-800 dark:text-zinc-100"
                        >
                          Tax Reserve
                        </label>
                        <span className="font-mono-ledger text-xs font-semibold text-[#121318] dark:text-white bg-slate-900/[0.06] dark:bg-white/[0.08] border border-slate-900/12 dark:border-white/15 rounded-lg px-2.5 py-1">
                          {splitStats.taxPct}% Tax Hold
                        </span>
                      </div>
                      <input
                        id="onb-tax-slider"
                        type="range"
                        min={0}
                        max={40}
                        value={splitStats.taxPct}
                        onChange={(e) =>
                          updateOnboardingData({ taxReservePct: Number(e.target.value) })
                        }
                        style={{
                          background: `linear-gradient(90deg, #9333EA 0%, #FF1E7A ${(splitStats.taxPct / 40) * 100}%, ${trackRemainder} ${(splitStats.taxPct / 40) * 100}%)`,
                        }}
                        className="jutes-range w-full"
                      />
                    </div>

                    {/* Manager Split Slider */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="onb-mgr-slider"
                          className="text-xs sm:text-[13px] font-semibold text-slate-800 dark:text-zinc-100"
                        >
                          Manager Split
                        </label>
                        <span className="font-mono-ledger text-xs font-semibold text-[#121318] dark:text-white bg-slate-900/[0.06] dark:bg-white/[0.08] border border-slate-900/12 dark:border-white/15 rounded-lg px-2.5 py-1">
                          {splitStats.mgrPct}% Agency
                        </span>
                      </div>
                      <input
                        id="onb-mgr-slider"
                        type="range"
                        min={0}
                        max={25}
                        value={splitStats.mgrPct}
                        onChange={(e) =>
                          updateOnboardingData({ managerSplitPct: Number(e.target.value) })
                        }
                        style={{
                          background: `linear-gradient(90deg, #1D4ED8 0%, #9333EA ${(splitStats.mgrPct / 25) * 100}%, ${trackRemainder} ${(splitStats.mgrPct / 25) * 100}%)`,
                        }}
                        className="jutes-range w-full"
                      />
                    </div>
                  </div>

                  {/* Giant Digital Take-Home Ticker */}
                  <div className="relative z-10 pt-4 border-t border-slate-900/10 dark:border-white/12 space-y-3">
                    <div className="flex items-baseline gap-3 flex-wrap">
                      <span className="dot-numeral text-5xl sm:text-[3.4rem] leading-none font-bold bg-gradient-to-r from-[#BE185D] via-[#6D28D9] to-[#1D4ED8] dark:from-[#FF7EB3] dark:via-[#D8B4FE] dark:to-[#F8FAFC] bg-clip-text text-transparent">
                        {splitStats.takeHomePct}%
                      </span>
                      <span className="text-sm sm:text-base font-semibold text-[#121318] dark:text-zinc-100">
                        Creator Net Take-Home
                      </span>
                    </div>

                    {/* Dual-Tone Responsive Allocation Progress Bar */}
                    <div
                      className="w-full h-3 rounded-full bg-slate-900/10 dark:bg-white/[0.1] overflow-hidden flex"
                      role="img"
                      aria-label={`Split allocation: ${splitStats.takeHomePct}% creator take-home, ${splitStats.mgrPct}% agency, ${splitStats.taxPct}% tax hold`}
                    >
                      <div
                        className="h-full transition-all duration-200"
                        style={{
                          width: `${splitStats.takeHomePct}%`,
                          background: 'linear-gradient(90deg, #1D4ED8 0%, #38BDF8 100%)',
                        }}
                      />
                      <div
                        className="h-full transition-all duration-200"
                        style={{
                          width: `${splitStats.mgrPct}%`,
                          background: '#9333EA',
                        }}
                      />
                      <div
                        className="h-full transition-all duration-200"
                        style={{
                          width: `${splitStats.taxPct}%`,
                          background: '#FF1E7A',
                        }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-ledger text-slate-600 dark:text-zinc-300">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#2563EB] dark:bg-[#38BDF8]" />
                        Take-home {splitStats.takeHomePct}%
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#9333EA]" />
                        Agency {splitStats.mgrPct}%
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#FF1E7A]" />
                        Tax {splitStats.taxPct}%
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {onboardingStep === 3 && (
            <section className="space-y-6">
              <div className="text-center max-w-2xl mx-auto space-y-2">
                <h1
                  className="font-display font-bold text-[#121318] dark:text-[#F8FAFC] tracking-tight leading-[1.06]"
                  style={{ fontSize: 'clamp(1.85rem, 3.6vw, 2.65rem)' }}
                >
                  Review Your Waterfall Split Rules
                </h1>
                <p className="text-sm text-slate-600 dark:text-zinc-200/90">
                  Preview how a sample {fmtSample(sampleGross)} sponsorship routes automatically on settlement.
                </p>
              </div>

              <div className="jutes-auth-glass jutes-chromatic-frame rounded-[24px] p-5 sm:p-7 max-w-3xl mx-auto w-full space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 relative z-10">
                  <div className="rounded-[18px] p-4 bg-[#FF1E7A]/[0.08] border border-[#FF1E7A]/25 dark:bg-[#FF1E7A]/12 dark:border-[#FF1E7A]/35">
                    <div className="text-xs text-slate-700 dark:text-zinc-200">Tax Reserve Vault</div>
                    <div className="dot-numeral text-2xl sm:text-3xl text-[#121318] dark:text-white mt-1.5">
                      {fmtSample(sampleTax)}
                    </div>
                    <div className="text-[11px] font-mono-ledger text-pink-700 dark:text-[#FF7EB3] mt-1">
                      {splitStats.taxPct}% auto-withheld
                    </div>
                  </div>

                  <div className="rounded-[18px] p-4 bg-[#9333EA]/[0.09] border border-[#9333EA]/28 dark:bg-[#9333EA]/14 dark:border-[#9333EA]/40">
                    <div className="text-xs text-slate-700 dark:text-zinc-200">Manager Escrow</div>
                    <div className="dot-numeral text-2xl sm:text-3xl text-[#121318] dark:text-white mt-1.5">
                      {fmtSample(sampleMgr)}
                    </div>
                    <div className="text-[11px] font-mono-ledger text-purple-700 dark:text-purple-200 mt-1">
                      {splitStats.mgrPct}% agency payout
                    </div>
                  </div>

                  <div className="rounded-[18px] p-4 bg-[#1D4ED8]/[0.09] border border-[#1D4ED8]/28 dark:bg-[#1D4ED8]/22 dark:border-[#38BDF8]/40">
                    <div className="text-xs text-slate-700 dark:text-zinc-200">Creator Net Take-Home</div>
                    <div className="dot-numeral text-2xl sm:text-3xl text-[#121318] dark:text-white mt-1.5">
                      {fmtSample(sampleNet)}
                    </div>
                    <div className="text-[11px] font-mono-ledger text-blue-700 dark:text-[#80BAFF] mt-1">
                      {splitStats.takeHomePct}% spendable
                    </div>
                  </div>
                </div>

                <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-900/10 dark:border-white/12">
                  <div>
                    <div className="flex justify-between text-xs text-slate-700 dark:text-zinc-200 mb-1.5">
                      <label htmlFor="onb-tax-review">Tax Reserve</label>
                      <span className="font-mono-ledger font-semibold">{splitStats.taxPct}%</span>
                    </div>
                    <input
                      id="onb-tax-review"
                      type="range"
                      min={0}
                      max={40}
                      value={splitStats.taxPct}
                      onChange={(e) =>
                        updateOnboardingData({ taxReservePct: Number(e.target.value) })
                      }
                      style={{
                        background: `linear-gradient(90deg, #9333EA 0%, #FF1E7A ${(splitStats.taxPct / 40) * 100}%, ${trackRemainder} ${(splitStats.taxPct / 40) * 100}%)`,
                      }}
                      className="jutes-range w-full"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs text-slate-700 dark:text-zinc-200 mb-1.5">
                      <label htmlFor="onb-mgr-review">Manager Split</label>
                      <span className="font-mono-ledger font-semibold">{splitStats.mgrPct}%</span>
                    </div>
                    <input
                      id="onb-mgr-review"
                      type="range"
                      min={0}
                      max={25}
                      value={splitStats.mgrPct}
                      onChange={(e) =>
                        updateOnboardingData({ managerSplitPct: Number(e.target.value) })
                      }
                      style={{
                        background: `linear-gradient(90deg, #1D4ED8 0%, #9333EA ${(splitStats.mgrPct / 25) * 100}%, ${trackRemainder} ${(splitStats.mgrPct / 25) * 100}%)`,
                      }}
                      className="jutes-range w-full"
                    />
                  </div>
                </div>
              </div>
            </section>
          )}

          {onboardingStep === 4 && (
            <section className="space-y-6">
              <div className="text-center max-w-2xl mx-auto space-y-2">
                <h1
                  className="font-display font-bold text-[#121318] dark:text-[#F8FAFC] tracking-tight leading-[1.06]"
                  style={{ fontSize: 'clamp(1.85rem, 3.6vw, 2.65rem)' }}
                >
                  Connect Your Payout Rail
                </h1>
                <p className="text-sm text-slate-600 dark:text-zinc-200/90">
                  Link where net creator earnings settle once brand invoices clear.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 max-w-3xl mx-auto w-full">
                {/* Payout Bank Card */}
                <div className="jutes-auth-glass jutes-chromatic-frame rounded-[24px] p-5 sm:p-6 flex flex-col justify-between gap-5">
                  <div className="relative z-10 space-y-3">
                    <div className="w-11 h-11 rounded-2xl bg-blue-600/12 border border-blue-600/25 text-blue-700 dark:bg-[#1D4ED8]/25 dark:border-[#80BAFF]/35 flex items-center justify-center dark:text-[#80BAFF]">
                      <Building2 className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#121318] dark:text-white">
                        {onboardingData.payoutRailLabel}
                      </h2>
                      <p className="text-xs text-slate-600 dark:text-zinc-300 mt-1">
                        {onboardingData.defaultCurrency === 'GHS'
                          ? 'Instant Paystack settlements in Ghanaian Cedi (GH₵).'
                          : onboardingData.defaultCurrency === 'EUR'
                            ? 'SEPA Instant euro payouts with transparent FX quotes.'
                            : 'Same-day ACH and wire settlements in US Dollars.'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={connectingBank}
                    onClick={handleConnectBank}
                    className={`relative z-10 w-full min-h-[46px] rounded-[13px] px-4 flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer active:scale-[0.98] ${
                      onboardingData.payoutConnected
                        ? 'bg-emerald-500/15 text-emerald-800 border border-emerald-600/35 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-400/40'
                        : 'jutes-google-btn text-[#121318] dark:text-white'
                    }`}
                  >
                    {connectingBank ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>Verifying payout rail…</span>
                      </>
                    ) : onboardingData.payoutConnected ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        <span>Payout Rail Verified</span>
                      </>
                    ) : (
                      <span>Connect Payout Account</span>
                    )}
                  </button>
                </div>

                {/* Ready-to-Launch Summary */}
                <div className="jutes-auth-glass rounded-[24px] p-5 sm:p-6 space-y-4">
                  <div className="flex items-center gap-2 text-xs font-mono-ledger text-pink-700 dark:text-[#FF7EB3]">
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Workspace Ready</span>
                  </div>
                  <dl className="space-y-3 text-xs">
                    <div className="flex items-center justify-between border-b border-slate-900/10 dark:border-white/10 pb-2.5">
                      <dt className="text-slate-600 dark:text-zinc-300">Creator</dt>
                      <dd className="font-semibold text-[#121318] dark:text-white">
                        {user?.name || 'Jackson Digital'}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between border-b border-slate-900/10 dark:border-white/10 pb-2.5">
                      <dt className="text-slate-600 dark:text-zinc-300">Connected Channels</dt>
                      <dd className="font-mono-ledger text-emerald-700 dark:text-emerald-300">
                        {Object.values(onboardingData.platforms).filter(Boolean).length} / 3
                        active
                      </dd>
                    </div>
                    <div className="flex items-center justify-between border-b border-slate-900/10 dark:border-white/10 pb-2.5">
                      <dt className="text-slate-600 dark:text-zinc-300">Default Splits</dt>
                      <dd className="font-mono-ledger text-[#121318] dark:text-white">
                        {splitStats.taxPct}% Tax · {splitStats.mgrPct}% Agency
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-slate-600 dark:text-zinc-300">Base Currency</dt>
                      <dd className="font-mono-ledger text-[#121318] dark:text-white">
                        {onboardingData.defaultCurrency} ({fx.symbol})
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            </section>
          )}
        </div>

        {/* Bottom Navigation Bar */}
        <footer className="space-y-3 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[12px] bg-white/80 hover:bg-white border border-slate-900/14 text-[#121318] dark:bg-white/[0.06] dark:hover:bg-white/[0.12] dark:border-white/14 text-xs sm:text-sm font-semibold dark:text-white min-h-[44px] transition-all cursor-pointer active:scale-[0.97]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back</span>
            </button>

            <div className="flex flex-wrap items-center gap-3 sm:gap-4 ml-auto">
              <button
                type="button"
                onClick={handleSkip}
                className="text-xs sm:text-[13px] font-medium text-slate-600 hover:text-[#121318] dark:text-zinc-300 dark:hover:text-white transition-colors px-2 py-2 min-h-[44px] cursor-pointer"
              >
                Skip for now
              </button>

              <button
                ref={ctaRef}
                type="button"
                onClick={handleNext}
                onPointerMove={handleMagneticMove}
                onPointerLeave={handleMagneticLeave}
                className="jutes-cta-gradient inline-flex items-center gap-2 px-5 sm:px-6 py-3 rounded-[13px] text-xs sm:text-sm font-semibold text-white min-h-[46px] cursor-pointer active:scale-[0.97]"
              >
                <span>{primaryCtaLabel}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-600 dark:text-zinc-300/85">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <span>
              {authMode === 'firebase'
                ? 'Encrypted cloud sync · Read-only platform telemetry.'
                : 'Local preview session · Sign in to sync across devices.'}
            </span>
          </p>
        </footer>
      </main>
    </div>
  );
}
