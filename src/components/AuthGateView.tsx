import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { AuthTab, validateAuthForm } from '../utils/auth';
import { AmbientGlassMotion } from './AmbientGlassMotion';

interface AuthGateViewProps {
  onAuthComplete?: (destination: 'onboarding' | 'dashboard', email: string) => void;
}

function GoogleGlyph() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.3-1.6 3.9-5.4 3.9-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12Z"
      />
      <path
        fill="#FBBC05"
        d="M2.5 12c0 1.5.4 2.9 1.1 4.2l3.4-2.6c-.2-.5-.3-1-.3-1.6s.1-1.1.3-1.6L3.6 7.8C2.9 9.1 2.5 10.5 2.5 12Z"
      />
      <path
        fill="#4285F4"
        d="M21.1 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.4c-.3 1.2-1 2.2-2 2.9l3.1 2.4c1.8-1.7 2.6-4.1 2.6-7.6Z"
      />
      <path
        fill="#34A853"
        d="M12 21.5c2.6 0 4.8-.9 6.5-2.3l-3.1-2.4c-.9.6-2 1-3.4 1-2.6 0-4.8-1.7-5.6-4.1L3 16.3c1.6 3.1 4.9 5.2 9 5.2Z"
      />
    </svg>
  );
}

function YouTubeGlyph() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="2" y="5" width="20" height="14" rx="4" fill="#EF233C" />
      <path d="M10 9.5L15 12L10 14.5V9.5Z" fill="#F8FAFC" />
    </svg>
  );
}

export function AuthGateView({ onAuthComplete }: AuthGateViewProps) {
  const {
    authStatus,
    authError,
    clearAuthError,
    slideDirection,
    authenticateWithEmail,
    authenticateWithOAuth,
    enterDemoWorkspace,
    requestPasswordReset,
    navigate,
  } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [tab, setTab] = useState<AuthTab>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [needsEmailEnable, setNeedsEmailEnable] = useState(false);
  const [resetMessage, setResetMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const [sendingReset, setSendingReset] = useState(false);
  const [touchedSubmit, setTouchedSubmit] = useState(false);

  // Pointer-tracked 3D spring tilt (±5deg max) for the glass auth card
  const cardRef = useRef<HTMLDivElement>(null);
  const ctaRef = useRef<HTMLButtonElement>(null);

  const isBusy = authStatus === 'authenticating';

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    if (
      document.documentElement.dataset.motion === 'reduced' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    const rotX = (-ny * 10).toFixed(2);
    const rotY = (nx * 10).toFixed(2);
    el.style.transform = `perspective(1200px) rotateX(${rotX}deg) rotateY(${rotY}deg)`;
    el.style.transition = 'transform 140ms cubic-bezier(0.22, 1, 0.36, 1)';
  };

  const handleCardPointerLeave = () => {
    const el = cardRef.current;
    if (!el) return;
    el.style.transition = 'transform 380ms cubic-bezier(0.16, 1, 0.3, 1)';
    el.style.transform = 'perspective(1200px) rotateX(0deg) rotateY(0deg)';
  };

  // Subtle magnetic pull on primary CTA
  const handleCtaMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'touch' || isBusy) return;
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

  const handleCtaLeave = () => {
    const btn = ctaRef.current;
    if (!btn) return;
    btn.style.transform = 'translate(0px, 0px)';
  };

  const handleTabChange = (next: AuthTab) => {
    setTab(next);
    setResetMessage(null);
    setNeedsEmailEnable(false);
    clearAuthError();
    if (touchedSubmit) {
      const check = validateAuthForm(email, password, next);
      setEmailError(check.emailError);
      setPasswordError(check.passwordError);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setTouchedSubmit(true);
    setResetMessage(null);
    clearAuthError();
    const check = validateAuthForm(email, password, tab);
    setEmailError(check.emailError);
    setPasswordError(check.passwordError);
    if (!check.valid) return;

    const result = await authenticateWithEmail(email, password, tab, (dest, u) => {
      onAuthComplete?.(dest, u.email);
    });
    setNeedsEmailEnable(Boolean(result.needsEmailProviderEnable));
  };

  const handleOAuth = async (provider: 'google' | 'youtube') => {
    if (isBusy) return;
    setResetMessage(null);
    setNeedsEmailEnable(false);
    clearAuthError();
    await authenticateWithOAuth(provider, (dest, u) => {
      onAuthComplete?.(dest, u.email);
    });
  };

  const handleForgotPassword = async () => {
    if (sendingReset || isBusy) return;
    clearAuthError();
    setResetMessage(null);
    if (!email.trim()) {
      setEmailError('Enter your email above to receive a password reset link.');
      return;
    }
    setSendingReset(true);
    const res = await requestPasswordReset(email);
    setSendingReset(false);
    if (res.ok) {
      setResetMessage({
        kind: 'ok',
        text: `Password reset email sent to ${email.trim()}. Check your inbox.`,
      });
    } else {
      setResetMessage({
        kind: 'err',
        text: res.error || 'Could not send reset email.',
      });
    }
  };

  const handleTryDemo = () => {
    if (isBusy) return;
    clearAuthError();
    enterDemoWorkspace((dest, u) => {
      onAuthComplete?.(dest, u.email);
    });
  };

  const animClass = slideDirection === 'back' ? 'jutes-slide-back' : 'jutes-slide-forward';

  return (
    <div className="min-h-screen jutes-auth-backdrop flex flex-col justify-between px-4 sm:px-6 py-5 sm:py-7 text-slate-900 dark:text-[#F8FAFC] selection:bg-[#FF1E7A] selection:text-white">
      <AmbientGlassMotion />
      {/* Minimal Top Brand Bar */}
      <header className="w-full max-w-[1160px] mx-auto flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('landing', { direction: 'back' })}
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 hover:text-slate-950 dark:text-zinc-200 dark:hover:text-white px-3 py-2 rounded-full bg-white/75 hover:bg-white dark:bg-white/[0.06] dark:hover:bg-white/[0.12] border border-slate-900/10 dark:border-white/10 min-h-[40px] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Landing</span>
        </button>

        <div className="flex items-center gap-2.5">
          <span className="text-[11px] font-mono-ledger text-slate-600 dark:text-zinc-300 hidden sm:inline">
            Jutes · Creator Financial OS
          </span>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            className="w-9 h-9 rounded-full bg-white/75 hover:bg-white dark:bg-white/[0.08] dark:hover:bg-white/[0.16] border border-slate-900/10 dark:border-white/12 text-slate-700 dark:text-zinc-200 flex items-center justify-center transition-all active:scale-95 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Centered Glass Auth Gate */}
      <main className={`flex-1 flex items-center justify-center py-6 sm:py-8 ${animClass}`}>
        <div
          ref={cardRef}
          onPointerMove={handleCardPointerMove}
          onPointerLeave={handleCardPointerLeave}
          className="w-full max-w-[432px] jutes-auth-glass jutes-chromatic-frame rounded-[28px] px-6 sm:px-8 py-7 sm:py-8 relative will-change-transform"
        >
          {/* Ambient inner top glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 w-56 h-36 rounded-full opacity-45 blur-3xl"
            style={{
              background:
                'radial-gradient(circle, rgba(255,30,122,0.75) 0%, rgba(147,51,234,0.55) 45%, rgba(29,78,216,0.35) 100%)',
            }}
          />

          {/* Centered Luminous 3D Jutes Logo */}
          <div className="relative z-10 flex flex-col items-center text-center mb-6">
            <div className="relative mb-4">
              <div
                aria-hidden="true"
                className="jutes-logo-halo absolute -inset-3 rounded-[24px] blur-xl opacity-75"
                style={{
                  background:
                    'linear-gradient(135deg, rgba(255,30,122,0.75), rgba(147,51,234,0.65), rgba(29,78,216,0.75))',
                }}
              />
              <img
                src="/assets/aistudio/Jutes_icon_c77e3998.jpeg"
                alt="Jutes ribbon logo"
                className="relative w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-[18px] object-cover border border-white/25 shadow-2xl"
                referrerPolicy="no-referrer"
              />
              {/* Subtle micro-dot texture overlay */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-[18px] opacity-25"
                style={{
                  backgroundImage:
                    'radial-gradient(rgba(255,255,255,0.6) 0.7px, transparent 0.7px)',
                  backgroundSize: '5px 5px',
                }}
              />
            </div>

            <h1 className="font-display font-bold text-[1.95rem] sm:text-[2.1rem] leading-[1.08] tracking-tight text-slate-900 dark:text-[#F8FAFC]">
              Welcome to Jutes
            </h1>
            <p className="text-xs sm:text-[13px] text-slate-600 dark:text-zinc-200/90 mt-1.5 leading-relaxed">
              The Financial Operating System for Digital Creators.
            </p>
          </div>

          {/* Interactive Sliding Glass Pill Tabs */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="relative z-10 grid grid-cols-2 p-1 rounded-[14px] bg-slate-900/[0.06] dark:bg-[#070709]/70 border border-slate-900/10 dark:border-white/12 mb-5"
          >
            <span
              aria-hidden="true"
              className="absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-[10px] transition-transform duration-300 pointer-events-none"
              style={{
                transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
                transform: tab === 'signin' ? 'translateX(4px)' : 'translateX(calc(100% + 4px))',
                background:
                  theme === 'dark'
                    ? 'linear-gradient(135deg, rgba(255,30,122,0.22) 0%, rgba(147,51,234,0.2) 50%, rgba(29,78,216,0.26) 100%)'
                    : 'rgba(255,255,255,0.95)',
                boxShadow:
                  theme === 'dark'
                    ? 'inset 0 0 0 1px rgba(255,30,122,0.55), 0 0 18px -6px rgba(147,51,234,0.6)'
                    : '0 2px 10px -2px rgba(15,23,42,0.12), inset 0 0 0 1px rgba(147,51,234,0.28)',
              }}
            />
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'signin'}
              onClick={() => handleTabChange('signin')}
              className={`relative z-10 py-2 text-xs font-semibold rounded-[10px] min-h-[36px] transition-colors cursor-pointer ${
                tab === 'signin'
                  ? 'text-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-zinc-300 dark:hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'signup'}
              onClick={() => handleTabChange('signup')}
              className={`relative z-10 py-2 text-xs font-semibold rounded-[10px] min-h-[36px] transition-colors cursor-pointer ${
                tab === 'signup'
                  ? 'text-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-zinc-300 dark:hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          {/* Inline Cloud Auth Error Banner */}
          {authError && (
            <div
              role="alert"
              className="relative z-10 mb-4 rounded-[14px] border border-rose-500/35 dark:border-rose-400/40 bg-rose-500/12 px-3.5 py-2.5 text-xs text-rose-800 dark:text-rose-100 flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-300 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="leading-relaxed">{authError}</p>
                {needsEmailEnable && (
                  <p className="text-[11px] text-rose-700/90 dark:text-rose-200/85">
                    Cloud sync works immediately with Google Sign-In above.
                  </p>
                )}
              </div>
            </div>
          )}

          {resetMessage && (
            <div
              role={resetMessage.kind === 'err' ? 'alert' : 'status'}
              className={`relative z-10 mb-4 rounded-[14px] border px-3.5 py-2.5 text-xs flex items-start gap-2.5 ${
                resetMessage.kind === 'ok'
                  ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-800 dark:text-emerald-100'
                  : 'border-rose-500/35 bg-rose-500/12 text-rose-800 dark:text-rose-100'
              }`}
            >
              {resetMessage.kind === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-300 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-300 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <p className="leading-relaxed">{resetMessage.text}</p>
            </div>
          )}

          {/* OAuth Options */}
          <div className="relative z-10 space-y-2.5">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => handleOAuth('google')}
              className={`jutes-google-btn w-full min-h-[46px] rounded-[13px] px-4 flex items-center justify-center gap-2.5 text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-[#F8FAFC] disabled:opacity-60 cursor-pointer ${
                needsEmailEnable ? 'ring-2 ring-[#38BDF8]/70' : ''
              }`}
            >
              <GoogleGlyph />
              <span>Continue with Google</span>
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => handleOAuth('youtube')}
              className="w-full min-h-[46px] rounded-[13px] px-4 bg-white/75 hover:bg-white dark:bg-white/[0.06] dark:hover:bg-white/[0.11] border border-slate-900/12 hover:border-slate-900/22 dark:border-white/14 dark:hover:border-white/25 flex items-center justify-center gap-2.5 text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-[#F8FAFC] transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.97] disabled:opacity-60 cursor-pointer"
            >
              <YouTubeGlyph />
              <span>Continue with YouTube Account</span>
            </button>
          </div>

          {/* Subtle Divider */}
          <div className="relative z-10 flex items-center gap-3 my-4">
            <span className="h-px flex-1 bg-slate-900/12 dark:bg-white/12" aria-hidden="true" />
            <span className="text-[11px] text-slate-600 dark:text-zinc-300 whitespace-nowrap">
              or continue with email
            </span>
            <span className="h-px flex-1 bg-slate-900/12 dark:bg-white/12" aria-hidden="true" />
          </div>

          {/* Floating Label Email & Password Form */}
          <form onSubmit={handleSubmit} noValidate className="relative z-10 space-y-3">
            <div>
              <div className={`jutes-input-shell ${emailError ? 'has-error' : ''}`}>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    clearAuthError();
                    if (touchedSubmit) {
                      setEmailError(validateAuthForm(e.target.value, password, tab).emailError);
                    }
                  }}
                  placeholder=" "
                  className="peer w-full bg-transparent px-4 pt-5 pb-2 text-sm text-slate-900 dark:text-[#F8FAFC] outline-none placeholder-transparent"
                />
                <label
                  htmlFor="auth-email"
                  className="pointer-events-none absolute left-4 top-3.5 text-xs text-slate-500 dark:text-zinc-300 transition-all duration-150 peer-focus:top-1.5 peer-focus:text-[10px] peer-focus:text-pink-600 dark:peer-focus:text-[#FF7EB3] peer-[:not(:placeholder-shown)]:top-1.5 peer-[:not(:placeholder-shown)]:text-[10px] peer-[:not(:placeholder-shown)]:text-slate-600 dark:peer-[:not(:placeholder-shown)]:text-zinc-300"
                >
                  Creator Email (e.g. name@creator.co)
                </label>
              </div>
              {emailError && (
                <p role="alert" className="text-[11px] text-rose-600 dark:text-rose-300 mt-1 px-1">
                  {emailError}
                </p>
              )}
            </div>

            <div>
              <div className={`jutes-input-shell ${passwordError ? 'has-error' : ''}`}>
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={tab === 'signup' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    clearAuthError();
                    if (touchedSubmit) {
                      setPasswordError(validateAuthForm(email, e.target.value, tab).passwordError);
                    }
                  }}
                  placeholder=" "
                  className="peer w-full bg-transparent pl-4 pr-12 pt-5 pb-2 text-sm text-slate-900 dark:text-[#F8FAFC] outline-none placeholder-transparent"
                />
                <label
                  htmlFor="auth-password"
                  className="pointer-events-none absolute left-4 top-3.5 text-xs text-slate-500 dark:text-zinc-300 transition-all duration-150 peer-focus:top-1.5 peer-focus:text-[10px] peer-focus:text-blue-700 dark:peer-focus:text-[#80BAFF] peer-[:not(:placeholder-shown)]:top-1.5 peer-[:not(:placeholder-shown)]:text-[10px] peer-[:not(:placeholder-shown)]:text-slate-600 dark:peer-[:not(:placeholder-shown)]:text-zinc-300"
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-zinc-300 dark:hover:text-white transition-colors absolute right-1 top-1/2 -translate-y-1/2 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4 transition-transform duration-150 scale-100" />
                  ) : (
                    <Eye className="w-4 h-4 transition-transform duration-150 scale-100" />
                  )}
                </button>
              </div>
              <div className="flex items-center justify-between mt-1 px-1 gap-2 min-h-[18px]">
                {passwordError ? (
                  <p role="alert" className="text-[11px] text-rose-600 dark:text-rose-300">
                    {passwordError}
                  </p>
                ) : (
                  <span />
                )}
                {tab === 'signin' && (
                  <button
                    type="button"
                    disabled={sendingReset || isBusy}
                    onClick={handleForgotPassword}
                    className="text-[11px] text-slate-600 hover:text-blue-700 dark:text-zinc-300 dark:hover:text-[#80BAFF] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                  >
                    {sendingReset ? 'Sending…' : 'Forgot password?'}
                  </button>
                )}
              </div>
            </div>

            {/* Primary Gradient CTA */}
            <button
              ref={ctaRef}
              type="submit"
              disabled={isBusy}
              onPointerMove={handleCtaMove}
              onPointerLeave={handleCtaLeave}
              className="jutes-cta-gradient w-full min-h-[48px] rounded-[13px] px-5 mt-1 flex items-center justify-center gap-2 text-sm font-semibold text-white disabled:opacity-75 cursor-pointer"
            >
              {isBusy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Authenticating…</span>
                </>
              ) : (
                <>
                  <span>{tab === 'signup' ? 'Create Cloud Account' : 'Enter Workspace'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          {/* Demo Preview Entry */}
          <div className="relative z-10 mt-3.5">
            <button
              type="button"
              disabled={isBusy}
              onClick={handleTryDemo}
              className="w-full min-h-[42px] rounded-[12px] px-4 bg-slate-900/[0.04] hover:bg-slate-900/[0.08] dark:bg-white/[0.04] dark:hover:bg-white/[0.09] border border-slate-900/10 hover:border-slate-900/20 dark:border-white/10 dark:hover:border-white/20 flex items-center justify-center gap-2 text-xs font-medium text-slate-700 hover:text-slate-950 dark:text-zinc-200 dark:hover:text-white transition-colors cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5 text-pink-600 dark:text-[#FF7EB3]" aria-hidden="true" />
              <span>Try Demo Workspace (local preview)</span>
            </button>
          </div>

          {/* Footer Toggle & Trust Caption */}
          <div className="relative z-10 mt-4 text-center space-y-2">
            <p className="text-xs text-slate-600 dark:text-zinc-300">
              {tab === 'signin' ? (
                <>
                  Don&apos;t have an account?{' '}
                  <button
                    type="button"
                    onClick={() => handleTabChange('signup')}
                    className="text-blue-700 hover:text-blue-900 dark:text-[#80BAFF] dark:hover:text-white font-semibold underline-offset-2 hover:underline cursor-pointer"
                  >
                    Sign up
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => handleTabChange('signin')}
                    className="text-pink-700 hover:text-pink-900 dark:text-[#FF7EB3] dark:hover:text-white font-semibold underline-offset-2 hover:underline cursor-pointer"
                  >
                    Sign in
                  </button>
                </>
              )}
            </p>

            <p className="flex items-start sm:items-center justify-center gap-1.5 text-[11px] text-slate-600 dark:text-zinc-300/90 leading-relaxed max-w-[300px] mx-auto">
              <ShieldCheck
                className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5 sm:mt-0"
                aria-hidden="true"
              />
              <span>
                Private cloud workspace synced across devices with per-account isolation.
              </span>
            </p>
          </div>
        </div>
      </main>

      <footer className="w-full max-w-[1160px] mx-auto text-center text-[11px] text-slate-600 dark:text-zinc-300/80">
        Encrypted cloud auth &amp; private creator ledger
      </footer>
    </div>
  );
}
