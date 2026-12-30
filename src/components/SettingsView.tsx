import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  MailCheck,
  Moon,
  RotateCcw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  UserCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { CurrencyCode, FX_RATES, JutesState } from '../types/jutes';

interface SettingsViewProps {
  state: JutesState;
  payoutRailLabel: string;
  onSaveFinancialSettings: (settings: {
    taxPct: number;
    mgrPct: number;
    currency: CurrencyCode;
    payoutRailLabel: string;
  }) => void;
  onSaveDisplayName: (displayName: string) => Promise<{ ok: boolean; error?: string }>;
  onExportJson: () => void;
  onResetDemoData: () => void;
}

const CURRENCIES: CurrencyCode[] = ['USD', 'GHS', 'EUR'];

export function SettingsView({
  state,
  payoutRailLabel,
  onSaveFinancialSettings,
  onSaveDisplayName,
  onExportJson,
  onResetDemoData,
}: SettingsViewProps) {
  const {
    user,
    authMode,
    emailVerified,
    isPasswordAccount,
    changeUserPassword,
    sendVerificationEmail,
    requestPasswordReset,
    navigate,
    signOut,
  } = useAuth();
  const { theme, setTheme, reducedMotion, setReducedMotion } = useTheme();

  // Profile form state
  const [displayName, setDisplayName] = useState(user?.name || 'Jackson Digital');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [verifyMsg, setVerifyMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [sendingVerify, setSendingVerify] = useState(false);

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Financial split drafts
  const [draftTax, setDraftTax] = useState(state.taxPct);
  const [draftMgr, setDraftMgr] = useState(state.mgrPct);
  const [draftCurrency, setDraftCurrency] = useState<CurrencyCode>(state.currency);
  const [draftRail, setDraftRail] = useState(payoutRailLabel || 'Bank Account •••• 2644');
  const [savedNotice, setSavedNotice] = useState(false);

  // Reset confirmation
  const [confirmingReset, setConfirmingReset] = useState(false);

  useEffect(() => {
    if (user?.name) setDisplayName(user.name);
  }, [user?.name]);

  useEffect(() => {
    setDraftTax(state.taxPct);
    setDraftMgr(state.mgrPct);
    setDraftCurrency(state.currency);
  }, [state.taxPct, state.mgrPct, state.currency]);

  useEffect(() => {
    if (payoutRailLabel) setDraftRail(payoutRailLabel);
  }, [payoutRailLabel]);

  const takeHomePct = Math.max(0, 100 - draftTax - draftMgr);
  const trackRemainder = theme === 'dark' ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)';

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    const clean = displayName.trim();
    if (!clean) {
      setProfileMsg({ kind: 'err', text: 'Display name cannot be empty.' });
      return;
    }
    setProfileSaving(true);
    const res = await onSaveDisplayName(clean);
    setProfileSaving(false);
    if (res.ok) {
      setProfileMsg({ kind: 'ok', text: 'Profile display name saved.' });
    } else {
      setProfileMsg({ kind: 'err', text: res.error || 'Could not update profile.' });
    }
  };

  const handleResendVerification = async () => {
    setSendingVerify(true);
    setVerifyMsg(null);
    const res = await sendVerificationEmail();
    setSendingVerify(false);
    setVerifyMsg(
      res.ok
        ? { kind: 'ok', text: 'Verification link sent. Check your inbox.' }
        : { kind: 'err', text: res.error || 'Could not send verification email.' },
    );
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    if (!currentPassword) {
      setPwMsg({ kind: 'err', text: 'Enter your current password.' });
      return;
    }
    if (newPassword.length < 6) {
      setPwMsg({ kind: 'err', text: 'New password must be at least 6 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwMsg({ kind: 'err', text: 'New passwords do not match.' });
      return;
    }
    setPwBusy(true);
    const res = await changeUserPassword(currentPassword, newPassword);
    setPwBusy(false);
    if (res.ok) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwMsg({ kind: 'ok', text: 'Password updated successfully.' });
    } else {
      setPwMsg({ kind: 'err', text: res.error || 'Could not update password.' });
    }
  };

  const handleSendReset = async () => {
    if (!user?.email) return;
    setPwBusy(true);
    setPwMsg(null);
    const res = await requestPasswordReset(user.email);
    setPwBusy(false);
    setPwMsg(
      res.ok
        ? { kind: 'ok', text: `Password reset email sent to ${user.email}.` }
        : { kind: 'err', text: res.error || 'Could not send reset email.' },
    );
  };

  const handleSaveFinancial = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveFinancialSettings({
      taxPct: Math.max(0, Math.min(40, Math.round(draftTax))),
      mgrPct: Math.max(0, Math.min(25, Math.round(draftMgr))),
      currency: draftCurrency,
      payoutRailLabel: draftRail.trim() || 'Bank Account •••• 2644',
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2600);
  };

  const inputClass =
    'w-full rounded-[12px] bg-white/90 dark:bg-[#101018] border border-slate-900/14 dark:border-white/15 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-[#9333EA] dark:focus:border-[#A855F7] transition-colors';

  return (
    <main className="max-w-[1260px] mx-auto px-3 sm:px-6 pt-3 pb-16 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1
            className="font-display font-bold text-slate-900 dark:text-[#F8FAFC] tracking-tight leading-[1.06]"
            style={{ fontSize: 'clamp(1.65rem, 3vw, 2.3rem)' }}
          >
            Account &amp; Split Settings
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-200/85 mt-1">
            Manage your profile, appearance, motion physics, security, and default payout splits.
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-mono-ledger border self-start sm:self-auto ${
            authMode === 'firebase'
              ? 'bg-emerald-500/12 border-emerald-600/25 dark:border-emerald-400/35 text-emerald-800 dark:text-emerald-200'
              : 'bg-white/75 dark:bg-white/[0.06] border-slate-900/12 dark:border-white/15 text-slate-700 dark:text-zinc-200'
          }`}
        >
          <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
          <span>
            {authMode === 'firebase'
              ? emailVerified
                ? 'Cloud Synced'
                : 'Cloud · Verify Email'
              : 'Demo Local Mode'}
          </span>
        </span>
      </div>

      {/* Appearance & Motion Tuning Strip */}
      <section className="jutes-glass rounded-[24px] p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#FF1E7A]/18 via-[#9333EA]/18 to-[#1D4ED8]/18 border border-[#9333EA]/25 dark:border-[#A855F7]/35 flex items-center justify-center text-purple-700 dark:text-purple-200 shrink-0">
              <Sparkles className="w-4.5 h-4.5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Appearance &amp; Motion
              </h2>
              <p className="text-xs text-slate-600 dark:text-zinc-300 mt-0.5">
                Choose between Alabaster Daylight and Obsidian Dark glass, and tune interface motion.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full lg:w-auto lg:min-w-[440px]">
            <div className="rounded-[16px] bg-slate-900/[0.04] dark:bg-[#0B0B11]/75 border border-slate-900/10 dark:border-white/10 p-1.5 flex items-center gap-1" role="group" aria-label="Theme mode">
              <button
                type="button"
                onClick={() => setTheme('light')}
                aria-pressed={theme === 'light'}
                className={`flex-1 min-h-[40px] rounded-[11px] px-3 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  theme === 'light'
                    ? 'bg-white text-slate-900 shadow-sm border border-slate-900/10'
                    : 'text-slate-600 hover:text-slate-900 dark:text-zinc-300 dark:hover:text-white'
                }`}
              >
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Light</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                aria-pressed={theme === 'dark'}
                className={`flex-1 min-h-[40px] rounded-[11px] px-3 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-[#070709] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 dark:text-zinc-300 dark:hover:text-white'
                }`}
              >
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Dark</span>
              </button>
            </div>

            <div className="rounded-[16px] bg-slate-900/[0.04] dark:bg-[#0B0B11]/75 border border-slate-900/10 dark:border-white/10 p-1.5 flex items-center gap-1" role="group" aria-label="Motion preference">
              <button
                type="button"
                onClick={() => setReducedMotion(false)}
                aria-pressed={!reducedMotion}
                className={`flex-1 min-h-[40px] rounded-[11px] px-3 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  !reducedMotion
                    ? 'bg-white text-slate-900 shadow-sm border border-slate-900/10 dark:bg-white dark:text-[#070709]'
                    : 'text-slate-600 hover:text-slate-900 dark:text-zinc-300 dark:hover:text-white'
                }`}
              >
                <span>Full Motion</span>
              </button>
              <button
                type="button"
                onClick={() => setReducedMotion(true)}
                aria-pressed={reducedMotion}
                className={`flex-1 min-h-[40px] rounded-[11px] px-3 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  reducedMotion
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-[#070709] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 dark:text-zinc-300 dark:hover:text-white'
                }`}
              >
                <span>Reduced</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Profile Card */}
        <section className="jutes-glass rounded-[24px] p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#9333EA]/14 dark:bg-[#9333EA]/20 border border-[#9333EA]/25 dark:border-[#A855F7]/35 flex items-center justify-center text-purple-700 dark:text-purple-200">
              <UserCircle2 className="w-4.5 h-4.5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Creator Profile
              </h2>
              <p className="text-xs text-slate-600 dark:text-zinc-300">
                Shown on invoices and workspace headers
              </p>
            </div>
          </div>

          <form onSubmit={handleProfileSave} className="space-y-3.5">
            <div>
              <label htmlFor="settings-name" className="block text-xs text-slate-700 dark:text-zinc-200 mb-1.5">
                Display / Studio Name
              </label>
              <input
                id="settings-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="settings-email" className="block text-xs text-slate-700 dark:text-zinc-200 mb-1.5">
                Account Email
              </label>
              <input
                id="settings-email"
                type="email"
                readOnly
                value={user?.email || 'Not signed in'}
                className="w-full rounded-[12px] bg-slate-900/[0.04] dark:bg-[#0B0B10] border border-slate-900/10 dark:border-white/10 px-3.5 py-2.5 text-sm text-slate-600 dark:text-zinc-300 cursor-not-allowed"
              />
            </div>

            {profileMsg && (
              <div
                role={profileMsg.kind === 'err' ? 'alert' : 'status'}
                className={`rounded-[12px] border px-3 py-2 text-xs flex items-center gap-2 ${
                  profileMsg.kind === 'ok'
                    ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-800 dark:text-emerald-100'
                    : 'border-rose-500/35 bg-rose-500/12 text-rose-800 dark:text-rose-100'
                }`}
              >
                {profileMsg.kind === 'ok' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{profileMsg.text}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2 text-xs">
                {authMode === 'firebase' ? (
                  emailVerified ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                      <MailCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Email verified</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={sendingVerify}
                      onClick={handleResendVerification}
                      className="text-blue-700 dark:text-[#80BAFF] hover:underline underline-offset-2 cursor-pointer disabled:opacity-60"
                    >
                      {sendingVerify ? 'Sending…' : 'Resend verification email'}
                    </button>
                  )
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate('auth')}
                    className="text-blue-700 dark:text-[#80BAFF] hover:underline underline-offset-2 cursor-pointer"
                  >
                    Sign in to enable cloud sync
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={profileSaving}
                className="px-4 py-2 rounded-full bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-[#070709] dark:hover:bg-zinc-200 text-xs font-semibold min-h-[40px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 active:scale-[0.97] transition-all"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{profileSaving ? 'Saving…' : 'Save Name'}</span>
              </button>
            </div>

            {verifyMsg && (
              <p
                role={verifyMsg.kind === 'err' ? 'alert' : 'status'}
                className={`text-xs ${verifyMsg.kind === 'ok' ? 'text-emerald-700 dark:text-emerald-200' : 'text-rose-700 dark:text-rose-200'}`}
              >
                {verifyMsg.text}
              </p>
            )}
          </form>
        </section>

        {/* Password & Security Card */}
        <section className="jutes-glass rounded-[24px] p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#1D4ED8]/14 dark:bg-[#1D4ED8]/22 border border-[#1D4ED8]/25 dark:border-[#80BAFF]/35 flex items-center justify-center text-blue-700 dark:text-[#80BAFF]">
              <KeyRound className="w-4.5 h-4.5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Password &amp; Security
              </h2>
              <p className="text-xs text-slate-600 dark:text-zinc-300">
                Update credentials or send a recovery email
              </p>
            </div>
          </div>

          {authMode === 'firebase' && isPasswordAccount ? (
            <form onSubmit={handlePasswordSubmit} className="space-y-3">
              <div>
                <label htmlFor="pw-current" className="block text-xs text-slate-700 dark:text-zinc-200 mb-1">
                  Current Password
                </label>
                <div className="relative">
                  <input
                    id="pw-current"
                    type={showCurrent ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className={`${inputClass} pr-11`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent((p) => !p)}
                    aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-zinc-300 dark:hover:text-white absolute right-1 top-1/2 -translate-y-1/2 cursor-pointer"
                  >
                    {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pw-new" className="block text-xs text-slate-700 dark:text-zinc-200 mb-1">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      id="pw-new"
                      type={showNew ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className={`${inputClass} pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNew((p) => !p)}
                      aria-label={showNew ? 'Hide new password' : 'Show new password'}
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-zinc-300 dark:hover:text-white absolute right-1 top-1/2 -translate-y-1/2 cursor-pointer"
                    >
                      {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="pw-confirm" className="block text-xs text-slate-700 dark:text-zinc-200 mb-1">
                    Confirm New
                  </label>
                  <input
                    id="pw-confirm"
                    type={showNew ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              {pwMsg && (
                <div
                  role={pwMsg.kind === 'err' ? 'alert' : 'status'}
                  className={`rounded-[12px] border px-3 py-2 text-xs flex items-center gap-2 ${
                    pwMsg.kind === 'ok'
                      ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-800 dark:text-emerald-100'
                      : 'border-rose-500/35 bg-rose-500/12 text-rose-800 dark:text-rose-100'
                  }`}
                >
                  {pwMsg.kind === 'ok' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{pwMsg.text}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  disabled={pwBusy}
                  onClick={handleSendReset}
                  className="text-xs text-slate-600 hover:text-blue-700 dark:text-zinc-300 dark:hover:text-[#80BAFF] transition-colors cursor-pointer disabled:opacity-60"
                >
                  Send password reset email
                </button>
                <button
                  type="submit"
                  disabled={pwBusy}
                  className="jutes-cta-gradient px-4 py-2 rounded-full text-xs font-semibold text-white min-h-[40px] cursor-pointer disabled:opacity-60"
                >
                  {pwBusy ? 'Updating…' : 'Update Password'}
                </button>
              </div>
            </form>
          ) : authMode === 'firebase' ? (
            <div className="rounded-[18px] bg-slate-900/[0.04] dark:bg-[#0B0B11]/80 border border-slate-900/10 dark:border-white/10 p-4 space-y-2.5">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>Managed by Google</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-zinc-300 leading-relaxed">
                Your account signs in securely with Google Sign-In. Password changes, 2-step verification, and recovery options are managed directly in your Google Account.
              </p>
            </div>
          ) : (
            <div className="rounded-[18px] bg-slate-900/[0.04] dark:bg-[#0B0B11]/80 border border-slate-900/10 dark:border-white/10 p-4 space-y-3">
              <p className="text-xs text-slate-700 dark:text-zinc-200 leading-relaxed">
                You are previewing Jutes in local Demo Mode. Sign in with Google or a cloud account to sync deals, retainers, and settings across devices.
              </p>
              <button
                type="button"
                onClick={() => navigate('auth')}
                className="jutes-cta-gradient px-4 py-2 rounded-full text-xs font-semibold text-white min-h-[40px] cursor-pointer"
              >
                Sign In with Cloud Account
              </button>
            </div>
          )}
        </section>

        {/* Financial Defaults & Revenue Splits */}
        <section className="jutes-glass rounded-[24px] p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#FF1E7A]/14 dark:bg-[#FF1E7A]/20 border border-[#FF1E7A]/25 dark:border-[#FF4D94]/35 flex items-center justify-center text-pink-700 dark:text-[#FF7EB3]">
              <SlidersHorizontal className="w-4.5 h-4.5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Default Splits &amp; Currency
              </h2>
              <p className="text-xs text-slate-600 dark:text-zinc-300">
                Applied automatically when deals or retainers settle
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveFinancial} className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="settings-tax" className="text-slate-700 dark:text-zinc-200 font-medium">
                  Tax Reserve Withholding
                </label>
                <span className="font-mono-ledger font-semibold text-pink-700 dark:text-[#FF7EB3]">
                  {draftTax}%
                </span>
              </div>
              <input
                id="settings-tax"
                type="range"
                min={0}
                max={40}
                value={draftTax}
                onChange={(e) => setDraftTax(Number(e.target.value))}
                style={{
                  background: `linear-gradient(90deg, #9333EA 0%, #FF1E7A ${(draftTax / 40) * 100}%, ${trackRemainder} ${(draftTax / 40) * 100}%)`,
                }}
                className="jutes-range w-full"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="settings-mgr" className="text-slate-700 dark:text-zinc-200 font-medium">
                  Manager / Agency Split
                </label>
                <span className="font-mono-ledger font-semibold text-purple-700 dark:text-purple-200">
                  {draftMgr}%
                </span>
              </div>
              <input
                id="settings-mgr"
                type="range"
                min={0}
                max={25}
                value={draftMgr}
                onChange={(e) => setDraftMgr(Number(e.target.value))}
                style={{
                  background: `linear-gradient(90deg, #1D4ED8 0%, #9333EA ${(draftMgr / 25) * 100}%, ${trackRemainder} ${(draftMgr / 25) * 100}%)`,
                }}
                className="jutes-range w-full"
              />
            </div>

            <div className="rounded-[14px] bg-slate-900/[0.04] dark:bg-[#0B0B11]/80 border border-slate-900/10 dark:border-white/10 px-3.5 py-2.5 flex items-center justify-between text-xs">
              <span className="text-slate-600 dark:text-zinc-300">Creator Net Take-Home</span>
              <span className="dot-numeral text-lg text-emerald-700 dark:text-emerald-300">
                {takeHomePct}%
              </span>
            </div>

            <div>
              <span className="block text-xs text-slate-700 dark:text-zinc-200 mb-2">
                Default Currency
              </span>
              <div className="grid grid-cols-3 gap-2">
                {CURRENCIES.map((code) => {
                  const active = draftCurrency === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setDraftCurrency(code)}
                      aria-pressed={active}
                      className={`py-2.5 rounded-[12px] text-xs font-mono-ledger font-semibold border transition-all active:scale-[0.97] min-h-[42px] cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-[#070709] dark:border-white'
                          : 'bg-white/80 text-slate-700 border-slate-900/12 hover:border-slate-900/25 dark:bg-[#101018] dark:text-zinc-200 dark:border-white/12 dark:hover:border-white/25'
                      }`}
                    >
                      {code} ({FX_RATES[code].symbol})
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="settings-rail" className="block text-xs text-slate-700 dark:text-zinc-200 mb-1.5">
                Primary Payout Rail Label
              </label>
              <input
                id="settings-rail"
                type="text"
                value={draftRail}
                onChange={(e) => setDraftRail(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              {savedNotice ? (
                <span className="text-xs text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Settings saved</span>
                </span>
              ) : (
                <span className="text-[11px] text-slate-600 dark:text-zinc-300">
                  Changes sync on save
                </span>
              )}

              <button
                type="submit"
                className="jutes-cta-gradient px-5 py-2 rounded-full text-xs font-semibold text-white min-h-[42px] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Save Settings</span>
              </button>
            </div>
          </form>
        </section>

        {/* Data, Backup & Session Card */}
        <section className="jutes-glass rounded-[24px] p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Data &amp; Backup
              </h2>
              <p className="text-xs text-slate-600 dark:text-zinc-300 mt-0.5">
                Export your complete ledger, deals, expenses, and retainers anytime.
              </p>
            </div>

            <dl className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between border-b border-slate-900/10 dark:border-white/10 pb-2">
                <dt className="text-slate-600 dark:text-zinc-300">Brand Deals</dt>
                <dd className="font-mono-ledger font-semibold text-slate-900 dark:text-white">
                  {state.deals.length}
                </dd>
              </div>
              <div className="flex items-center justify-between border-b border-slate-900/10 dark:border-white/10 pb-2">
                <dt className="text-slate-600 dark:text-zinc-300">Ledger Entries</dt>
                <dd className="font-mono-ledger font-semibold text-slate-900 dark:text-white">
                  {state.ledger.length}
                </dd>
              </div>
              <div className="flex items-center justify-between border-b border-slate-900/10 dark:border-white/10 pb-2">
                <dt className="text-slate-600 dark:text-zinc-300">Operating Expenses</dt>
                <dd className="font-mono-ledger font-semibold text-slate-900 dark:text-white">
                  {state.expenses.length}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-600 dark:text-zinc-300">Recurring Retainers</dt>
                <dd className="font-mono-ledger font-semibold text-slate-900 dark:text-white">
                  {state.retainers.length}
                </dd>
              </div>
            </dl>
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={onExportJson}
              className="w-full min-h-[44px] rounded-[13px] px-4 bg-slate-900/[0.06] hover:bg-slate-900/[0.11] dark:bg-white/[0.08] dark:hover:bg-white/[0.15] border border-slate-900/12 dark:border-white/14 text-xs font-semibold text-slate-900 dark:text-white inline-flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.98]"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Export Workspace Backup (JSON)</span>
            </button>

            {confirmingReset ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetDemoData();
                    setConfirmingReset(false);
                  }}
                  className="flex-1 min-h-[44px] rounded-[13px] bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
                >
                  Confirm Reset Data
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingReset(false)}
                  className="px-4 min-h-[44px] rounded-[13px] bg-slate-900/[0.08] hover:bg-slate-900/[0.14] dark:bg-white/10 dark:hover:bg-white/20 text-xs font-semibold text-slate-800 dark:text-zinc-100 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingReset(true)}
                className="w-full min-h-[44px] rounded-[13px] px-4 bg-slate-900/[0.03] hover:bg-rose-500/10 dark:bg-white/[0.04] dark:hover:bg-rose-500/15 border border-slate-900/10 dark:border-white/12 hover:border-rose-500/35 dark:hover:border-rose-400/40 text-xs font-semibold text-slate-700 hover:text-rose-700 dark:text-zinc-200 dark:hover:text-rose-200 inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Reset Local Starter Data</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void signOut()}
              className="w-full min-h-[44px] rounded-[13px] px-4 bg-rose-500/10 hover:bg-rose-500/18 dark:bg-rose-500/12 dark:hover:bg-rose-500/22 border border-rose-500/25 dark:border-rose-400/25 text-xs font-semibold text-rose-700 dark:text-rose-200 inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
