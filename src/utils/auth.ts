export type AppRoute = 'landing' | 'auth' | 'onboarding' | 'dashboard';
export type AuthStatus = 'unauthenticated' | 'authenticating' | 'authenticated';
export type AuthTab = 'signin' | 'signup';
export type OnboardingStep = 1 | 2 | 3 | 4;

export interface AuthUser {
  email: string;
  name: string;
  isNewUser: boolean;
  onboardingStep: OnboardingStep;
  provider?: 'email' | 'google' | 'youtube';
}

export interface OnboardingPlatforms {
  youtube: boolean;
  tiktok: boolean;
  instagram: boolean;
}

export interface OnboardingData {
  platforms: OnboardingPlatforms;
  taxReservePct: number;
  managerSplitPct: number;
  defaultCurrency: 'USD' | 'GHS' | 'EUR';
  payoutConnected: boolean;
  payoutRailLabel: string;
}

export interface AuthSession {
  authStatus: AuthStatus;
  user: AuthUser | null;
  onboardingData: OnboardingData;
}

export const AUTH_STORAGE_KEY = 'jutes_auth_session_v1';
export const ONBOARDING_COMPLETED_KEY = 'onboarding_completed';

export const DEFAULT_ONBOARDING_DATA: OnboardingData = {
  platforms: {
    youtube: true,
    tiktok: false,
    instagram: false,
  },
  taxReservePct: 25,
  managerSplitPct: 15,
  defaultCurrency: 'USD',
  payoutConnected: false,
  payoutRailLabel: 'Bank Account •••• 2644',
};

export const INITIAL_AUTH_SESSION: AuthSession = {
  authStatus: 'unauthenticated',
  user: null,
  onboardingData: DEFAULT_ONBOARDING_DATA,
};

export function clampOnboardingStep(value: number): OnboardingStep {
  if (!Number.isFinite(value) || value <= 1) return 1;
  if (value === 2) return 2;
  if (value === 3) return 3;
  return 4;
}

export function parseAppRoute(
  pathname: string,
  search = '',
): { route: AppRoute; onboardingStep: OnboardingStep } {
  const cleanPath = (pathname || '/').replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const rawStep = Number(params.get('step') || '1');
  const onboardingStep = clampOnboardingStep(rawStep);

  if (cleanPath === '/auth') {
    return { route: 'auth', onboardingStep: 1 };
  }
  if (cleanPath === '/onboarding') {
    return { route: 'onboarding', onboardingStep };
  }
  if (
    cleanPath === '/dashboard' ||
    cleanPath === '/app' ||
    cleanPath === '/studio' ||
    cleanPath === '/ledger' ||
    cleanPath === '/attribution'
  ) {
    return { route: 'dashboard', onboardingStep };
  }
  return { route: 'landing', onboardingStep };
}

export function buildRouteUrl(route: AppRoute, onboardingStep?: OnboardingStep): string {
  switch (route) {
    case 'auth':
      return '/auth';
    case 'onboarding':
      return `/onboarding?step=${clampOnboardingStep(onboardingStep ?? 1)}`;
    case 'dashboard':
      return '/dashboard';
    case 'landing':
    default:
      return '/';
  }
}

export function isNewCreatorEmail(email: string, mode: AuthTab): boolean {
  if (mode === 'signup') return true;
  const normalized = email.trim().toLowerCase();
  return normalized.includes('new@');
}

export function deriveNameFromEmail(email: string): string {
  const local = email.trim().split('@')[0] || 'Creator';
  const cleaned = local.replace(/[._-]+/g, ' ').replace(/\d+/g, '').trim();
  if (!cleaned) return 'Creator Studio';
  return cleaned
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');
}

export interface AuthValidationResult {
  valid: boolean;
  emailError: string | null;
  passwordError: string | null;
}

export function validateAuthForm(
  email: string,
  password: string,
  mode: AuthTab,
): AuthValidationResult {
  const trimmedEmail = email.trim();
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  let emailError: string | null = null;
  let passwordError: string | null = null;

  if (!trimmedEmail) {
    emailError = 'Enter your creator email address.';
  } else if (!emailPattern.test(trimmedEmail)) {
    emailError = 'Enter a valid email address (e.g. name@creator.co).';
  }

  if (!password) {
    passwordError = 'Enter your password to continue.';
  } else if (mode === 'signup' && password.length < 6) {
    passwordError = 'Password must be at least 6 characters.';
  } else if (mode === 'signin' && password.length < 4) {
    passwordError = 'Password must be at least 4 characters.';
  }

  return {
    valid: !emailError && !passwordError,
    emailError,
    passwordError,
  };
}

export function computeOnboardingTakeHomePct(
  taxReservePct: number,
  managerSplitPct: number,
): {
  taxPct: number;
  mgrPct: number;
  takeHomePct: number;
} {
  const taxPct = Math.max(0, Math.min(40, Math.round(taxReservePct)));
  const mgrPct = Math.max(0, Math.min(25, Math.round(managerSplitPct)));
  const takeHomePct = Math.max(0, 100 - taxPct - mgrPct);
  return { taxPct, mgrPct, takeHomePct };
}
