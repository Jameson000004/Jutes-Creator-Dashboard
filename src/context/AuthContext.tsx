import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  EmailAuthProvider,
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updatePassword as firebaseUpdatePassword,
  updateProfile as firebaseUpdateProfile,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import {
  AUTH_STORAGE_KEY,
  AppRoute,
  AuthSession,
  AuthStatus,
  AuthTab,
  AuthUser,
  DEFAULT_ONBOARDING_DATA,
  INITIAL_AUTH_SESSION,
  ONBOARDING_COMPLETED_KEY,
  OnboardingData,
  OnboardingPlatforms,
  OnboardingStep,
  buildRouteUrl,
  clampOnboardingStep,
  deriveNameFromEmail,
  isNewCreatorEmail,
  parseAppRoute,
} from '../utils/auth';

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  needsEmailProviderEnable?: boolean;
}

interface AuthContextValue {
  route: AppRoute;
  onboardingStep: OnboardingStep;
  slideDirection: 'forward' | 'back';
  isWarping: boolean;
  authReady: boolean;
  authStatus: AuthStatus;
  authMode: 'firebase' | 'demo' | 'none';
  firebaseUser: User | null;
  firebaseUid: string | null;
  emailVerified: boolean;
  isPasswordAccount: boolean;
  authError: string | null;
  user: AuthUser | null;
  onboardingData: OnboardingData;
  onboardingCompleted: boolean;
  clearAuthError: () => void;
  navigate: (
    nextRoute: AppRoute,
    options?: {
      step?: OnboardingStep;
      direction?: 'forward' | 'back';
      replace?: boolean;
    },
  ) => void;
  setOnboardingStep: (step: OnboardingStep, direction?: 'forward' | 'back') => void;
  authenticateWithEmail: (
    email: string,
    password: string,
    mode: AuthTab,
    onComplete?: (destination: 'onboarding' | 'dashboard', user: AuthUser) => void,
  ) => Promise<AuthActionResult>;
  authenticateWithOAuth: (
    provider: 'google' | 'youtube',
    onComplete?: (destination: 'onboarding' | 'dashboard', user: AuthUser) => void,
  ) => Promise<AuthActionResult>;
  enterDemoWorkspace: (
    onComplete?: (destination: 'onboarding' | 'dashboard', user: AuthUser) => void,
  ) => void;
  updateUserProfile: (
    patch: Partial<Pick<AuthUser, 'name' | 'email'>>,
  ) => Promise<AuthActionResult>;
  changeUserPassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<AuthActionResult>;
  sendVerificationEmail: () => Promise<AuthActionResult>;
  requestPasswordReset: (email: string) => Promise<AuthActionResult>;
  setOnboardingPlatform: (platform: keyof OnboardingPlatforms, connected: boolean) => void;
  updateOnboardingData: (patch: Partial<OnboardingData>) => void;
  completeOnboarding: (onSync?: (data: OnboardingData) => void) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function formatFirebaseAuthError(err: unknown): {
  message: string;
  needsEmailProviderEnable?: boolean;
} {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found':
      return {
        message:
          'Email/Password sign-in is not enabled yet in Firebase Console. Sign in with Google below or enable Email/Password under Authentication → Sign-in method.',
        needsEmailProviderEnable: true,
      };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return { message: 'Incorrect email or password. Please check your details and try again.' };
    case 'auth/email-already-in-use':
      return { message: 'An account already exists for that email. Try signing in instead.' };
    case 'auth/weak-password':
      return { message: 'Choose a stronger password (at least 6 characters).' };
    case 'auth/popup-closed-by-user':
      return { message: 'Sign-in popup was closed before completing.' };
    case 'auth/popup-blocked':
      return { message: 'Browser blocked the sign-in popup. Allow popups for this site and try again.' };
    case 'auth/too-many-requests':
      return { message: 'Too many attempts. Please wait a moment and try again.' };
    case 'auth/requires-recent-login':
      return { message: 'Please confirm your current password or sign in again before changing it.' };
    case 'auth/network-request-failed':
      return { message: 'Network error contacting authentication server. Check your connection.' };
    default:
      return {
        message:
          err instanceof Error
            ? err.message.replace(/^Firebase:\s*/i, '')
            : 'Authentication failed. Please try again.',
      };
  }
}

function loadAuthSession(): AuthSession {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return INITIAL_AUTH_SESSION;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    return {
      authStatus:
        parsed.authStatus === 'authenticated' ? 'authenticated' : 'unauthenticated',
      user: parsed.user
        ? {
            email: parsed.user.email || 'jackson@digital.co',
            name: parsed.user.name || 'Jackson Digital',
            isNewUser: Boolean(parsed.user.isNewUser),
            onboardingStep: clampOnboardingStep(parsed.user.onboardingStep || 1),
            provider: parsed.user.provider || 'email',
          }
        : null,
      onboardingData: {
        ...DEFAULT_ONBOARDING_DATA,
        ...(parsed.onboardingData || {}),
        platforms: {
          ...DEFAULT_ONBOARDING_DATA.platforms,
          ...(parsed.onboardingData?.platforms || {}),
        },
      },
    };
  } catch {
    return INITIAL_AUTH_SESSION;
  }
}

function loadOnboardingCompleted(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_COMPLETED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const initialParsed = parseAppRoute(
    typeof window !== 'undefined' ? window.location.pathname : '/',
    typeof window !== 'undefined' ? window.location.search : '',
  );

  const [route, setRoute] = useState<AppRoute>(initialParsed.route);
  const [onboardingStep, setStepState] = useState<OnboardingStep>(
    initialParsed.onboardingStep,
  );
  const [slideDirection, setSlideDirection] = useState<'forward' | 'back'>('forward');
  const [isWarping, setIsWarping] = useState(false);

  const [session, setSession] = useState<AuthSession>(loadAuthSession);
  const [authReady, setAuthReady] = useState(false);
  const [authMode, setAuthMode] = useState<'firebase' | 'demo' | 'none'>(() =>
    loadAuthSession().authStatus === 'authenticated' ? 'demo' : 'none',
  );
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [onboardingCompleted, setOnboardingCompleted] = useState<boolean>(
    loadOnboardingCompleted,
  );

  // Subscribe to real Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      setAuthReady(true);
      if (fbUser) {
        setAuthMode('firebase');
        const email = fbUser.email || 'creator@jutes.app';
        const displayName = fbUser.displayName || deriveNameFromEmail(email);
        const provider = fbUser.providerData.some((p) => p.providerId === 'google.com')
          ? 'google'
          : 'email';
        setSession((prev) => ({
          ...prev,
          authStatus: 'authenticated',
          user: {
            email,
            name: displayName,
            isNewUser: prev.user?.isNewUser ?? false,
            onboardingStep: prev.user?.onboardingStep ?? 1,
            provider,
          },
        }));
      }
    });
    return unsubscribe;
  }, []);

  // Persist local session metadata (non-sensitive profile/onboarding draft)
  useEffect(() => {
    try {
      const toPersist: AuthSession = {
        ...session,
        authStatus:
          session.authStatus === 'authenticating'
            ? 'unauthenticated'
            : session.authStatus,
      };
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(toPersist));
    } catch {
      // Ignore storage quota errors
    }
  }, [session]);

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseAppRoute(window.location.pathname, window.location.search);
      setRoute(parsed.route);
      setStepState(parsed.onboardingStep);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const navigate = useCallback(
    (
      nextRoute: AppRoute,
      options?: {
        step?: OnboardingStep;
        direction?: 'forward' | 'back';
        replace?: boolean;
      },
    ) => {
      const nextStep = clampOnboardingStep(options?.step ?? onboardingStep);
      setSlideDirection(options?.direction ?? 'forward');
      setRoute(nextRoute);
      if (nextRoute === 'onboarding') {
        setStepState(nextStep);
      }
      const nextUrl = buildRouteUrl(nextRoute, nextStep);
      if (typeof window !== 'undefined') {
        const currentUrl = window.location.pathname + window.location.search;
        if (currentUrl !== nextUrl) {
          if (options?.replace) {
            window.history.replaceState({}, '', nextUrl);
          } else {
            window.history.pushState({}, '', nextUrl);
          }
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [onboardingStep],
  );

  const setOnboardingStep = useCallback(
    (step: OnboardingStep, direction: 'forward' | 'back' = 'forward') => {
      const clamped = clampOnboardingStep(step);
      setSlideDirection(direction);
      setStepState(clamped);
      setSession((prev) => ({
        ...prev,
        user: prev.user ? { ...prev.user, onboardingStep: clamped } : null,
      }));
      if (typeof window !== 'undefined') {
        const nextUrl = buildRouteUrl('onboarding', clamped);
        window.history.pushState({}, '', nextUrl);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [],
  );

  const authenticateWithEmail = useCallback(
    async (
      email: string,
      password: string,
      mode: AuthTab,
      onComplete?: (destination: 'onboarding' | 'dashboard', user: AuthUser) => void,
    ): Promise<AuthActionResult> => {
      setAuthError(null);
      setSession((prev) => ({ ...prev, authStatus: 'authenticating' }));
      const cleanEmail = email.trim().toLowerCase();
      try {
        const cred =
          mode === 'signup'
            ? await createUserWithEmailAndPassword(auth, cleanEmail, password)
            : await signInWithEmailAndPassword(auth, cleanEmail, password);

        if (mode === 'signup') {
          const derivedName = deriveNameFromEmail(cleanEmail);
          await firebaseUpdateProfile(cred.user, { displayName: derivedName }).catch(() => {});
          await sendEmailVerification(cred.user).catch(() => {});
        }

        const isNewUser = isNewCreatorEmail(cleanEmail, mode);
        const nextUser: AuthUser = {
          email: cred.user.email || cleanEmail,
          name: cred.user.displayName || deriveNameFromEmail(cleanEmail),
          isNewUser,
          onboardingStep: 1,
          provider: 'email',
        };
        setAuthMode('firebase');
        setSession((prev) => ({
          ...prev,
          authStatus: 'authenticated',
          user: nextUser,
        }));
        const dest = isNewUser ? 'onboarding' : 'dashboard';
        navigate(dest, { step: 1, direction: 'forward' });
        onComplete?.(dest, nextUser);
        return { ok: true };
      } catch (err) {
        const formatted = formatFirebaseAuthError(err);
        setAuthError(formatted.message);
        setSession((prev) => ({ ...prev, authStatus: 'unauthenticated' }));
        return {
          ok: false,
          error: formatted.message,
          needsEmailProviderEnable: formatted.needsEmailProviderEnable,
        };
      }
    },
    [navigate],
  );

  const authenticateWithOAuth = useCallback(
    async (
      provider: 'google' | 'youtube',
      onComplete?: (destination: 'onboarding' | 'dashboard', user: AuthUser) => void,
    ): Promise<AuthActionResult> => {
      setAuthError(null);
      setSession((prev) => ({ ...prev, authStatus: 'authenticating' }));
      try {
        const cred = await signInWithPopup(auth, googleProvider);
        const email = cred.user.email || 'creator@jutes.app';
        const isNewUser =
          provider === 'youtube' ||
          (!loadOnboardingCompleted() &&
            cred.user.metadata.creationTime === cred.user.metadata.lastSignInTime);
        const nextUser: AuthUser = {
          email,
          name: cred.user.displayName || deriveNameFromEmail(email),
          isNewUser,
          onboardingStep: isNewUser ? 2 : 1,
          provider,
        };
        setAuthMode('firebase');
        setSession((prev) => ({
          ...prev,
          authStatus: 'authenticated',
          user: nextUser,
          onboardingData: {
            ...prev.onboardingData,
            platforms: {
              ...prev.onboardingData.platforms,
              youtube: true,
            },
          },
        }));
        const dest = isNewUser ? 'onboarding' : 'dashboard';
        navigate(dest, { step: isNewUser ? 2 : 1, direction: 'forward' });
        onComplete?.(dest, nextUser);
        return { ok: true };
      } catch (err) {
        const formatted = formatFirebaseAuthError(err);
        setAuthError(formatted.message);
        setSession((prev) => ({ ...prev, authStatus: 'unauthenticated' }));
        return { ok: false, error: formatted.message };
      }
    },
    [navigate],
  );

  const enterDemoWorkspace = useCallback(
    (onComplete?: (destination: 'onboarding' | 'dashboard', user: AuthUser) => void) => {
      setAuthError(null);
      const demoUser: AuthUser = {
        email: 'jackson@digital.co',
        name: 'Jackson Digital',
        isNewUser: false,
        onboardingStep: 4,
        provider: 'email',
      };
      setAuthMode('demo');
      setSession((prev) => ({
        ...prev,
        authStatus: 'authenticated',
        user: demoUser,
      }));
      navigate('dashboard', { direction: 'forward' });
      onComplete?.('dashboard', demoUser);
    },
    [navigate],
  );

  const updateUserProfile = useCallback(
    async (
      patch: Partial<Pick<AuthUser, 'name' | 'email'>>,
    ): Promise<AuthActionResult> => {
      const nextName = (patch.name ?? session.user?.name ?? 'Creator Studio').trim();
      if (!nextName) {
        return { ok: false, error: 'Display name cannot be empty.' };
      }
      if (auth.currentUser && patch.name) {
        try {
          await firebaseUpdateProfile(auth.currentUser, { displayName: nextName });
        } catch (err) {
          const formatted = formatFirebaseAuthError(err);
          return { ok: false, error: formatted.message };
        }
      }
      setSession((prev) => ({
        ...prev,
        user: {
          email: patch.email ?? prev.user?.email ?? 'creator@jutes.app',
          name: nextName,
          isNewUser: prev.user?.isNewUser ?? false,
          onboardingStep: prev.user?.onboardingStep ?? onboardingStep,
          provider: prev.user?.provider ?? 'email',
        },
      }));
      return { ok: true };
    },
    [onboardingStep, session.user?.name],
  );

  const changeUserPassword = useCallback(
    async (
      currentPassword: string,
      newPassword: string,
    ): Promise<AuthActionResult> => {
      if (!auth.currentUser || !auth.currentUser.email) {
        return {
          ok: false,
          error: 'Sign in with a cloud Email/Password account to change your password.',
        };
      }
      if (newPassword.length < 6) {
        return { ok: false, error: 'New password must be at least 6 characters.' };
      }
      const hasPassword = auth.currentUser.providerData.some(
        (p) => p.providerId === 'password',
      );
      if (!hasPassword) {
        return {
          ok: false,
          error: 'Your account uses Google Sign-In. Manage your password in your Google Account.',
        };
      }
      try {
        const cred = EmailAuthProvider.credential(auth.currentUser.email, currentPassword);
        await reauthenticateWithCredential(auth.currentUser, cred);
        await firebaseUpdatePassword(auth.currentUser, newPassword);
        return { ok: true };
      } catch (err) {
        const formatted = formatFirebaseAuthError(err);
        return { ok: false, error: formatted.message };
      }
    },
    [],
  );

  const sendVerificationEmail = useCallback(async (): Promise<AuthActionResult> => {
    if (!auth.currentUser) return { ok: false, error: 'Sign in first.' };
    try {
      await sendEmailVerification(auth.currentUser);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: formatFirebaseAuthError(err).message };
    }
  }, []);

  const requestPasswordReset = useCallback(
    async (email: string): Promise<AuthActionResult> => {
      const clean = email.trim();
      if (!clean) return { ok: false, error: 'Enter your email address first.' };
      try {
        await sendPasswordResetEmail(auth, clean);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: formatFirebaseAuthError(err).message };
      }
    },
    [],
  );

  const setOnboardingPlatform = useCallback(
    (platform: keyof OnboardingPlatforms, connected: boolean) => {
      setSession((prev) => ({
        ...prev,
        onboardingData: {
          ...prev.onboardingData,
          platforms: {
            ...prev.onboardingData.platforms,
            [platform]: connected,
          },
        },
      }));
    },
    [],
  );

  const updateOnboardingData = useCallback((patch: Partial<OnboardingData>) => {
    setSession((prev) => ({
      ...prev,
      onboardingData: {
        ...prev.onboardingData,
        ...patch,
      },
    }));
  }, []);

  const completeOnboarding = useCallback(
    (onSync?: (data: OnboardingData) => void) => {
      const syncedData = session.onboardingData;
      setIsWarping(true);
      try {
        localStorage.setItem(ONBOARDING_COMPLETED_KEY, 'true');
      } catch {
        // Ignore storage errors
      }
      setOnboardingCompleted(true);
      setSession((prev) => {
        const activeUser: AuthUser = prev.user
          ? { ...prev.user, isNewUser: false, onboardingStep: 4 }
          : {
              email: 'jackson@digital.co',
              name: 'Jackson Digital',
              isNewUser: false,
              onboardingStep: 4,
              provider: 'email',
            };
        return {
          ...prev,
          authStatus: 'authenticated',
          user: activeUser,
        };
      });
      onSync?.(syncedData);

      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      window.setTimeout(
        () => {
          navigate('dashboard', { direction: 'forward', replace: true });
          window.setTimeout(() => setIsWarping(false), reducedMotion ? 0 : 280);
        },
        reducedMotion ? 50 : 520,
      );
    },
    [navigate, session.onboardingData],
  );

  const signOut = useCallback(async () => {
    if (auth.currentUser) {
      await firebaseSignOut(auth).catch(() => {});
    }
    setFirebaseUser(null);
    setAuthMode('none');
    setAuthError(null);
    setSession((prev) => ({
      ...prev,
      authStatus: 'unauthenticated',
      user: null,
    }));
    navigate('auth', { direction: 'back' });
  }, [navigate]);

  const isPasswordAccount = Boolean(
    firebaseUser?.providerData.some((p) => p.providerId === 'password'),
  );

  return (
    <AuthContext.Provider
      value={{
        route,
        onboardingStep,
        slideDirection,
        isWarping,
        authReady,
        authStatus: session.authStatus,
        authMode,
        firebaseUser,
        firebaseUid: firebaseUser?.uid ?? null,
        emailVerified: Boolean(firebaseUser?.emailVerified),
        isPasswordAccount,
        authError,
        user: session.user,
        onboardingData: session.onboardingData,
        onboardingCompleted,
        clearAuthError,
        navigate,
        setOnboardingStep,
        authenticateWithEmail,
        authenticateWithOAuth,
        enterDemoWorkspace,
        updateUserProfile,
        changeUserPassword,
        sendVerificationEmail,
        requestPasswordReset,
        setOnboardingPlatform,
        updateOnboardingData,
        completeOnboarding,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
