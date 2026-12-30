import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Eye, EyeOff, LogOut, MailWarning, Menu, Moon, Search, Settings, Sun, X } from 'lucide-react';
import {
  BrandDeal,
  ChannelName,
  CurrencyCode,
  DealStage,
  INITIAL_EXPENSES,
  INITIAL_RETAINERS,
  INITIAL_STATE,
  InvoiceDetails,
  JUTES_STORAGE_KEY,
  JutesState,
  OperatingExpense,
  PaymentTerms,
  RecurringRetainer,
  TimeWindow,
  ViewMode,
} from './types/jutes';
import {
  advanceRetainerDate,
  buildExpenseLedgerEntry,
  buildRetainerLedgerEntries,
  buildSettlementLedgerEntries,
  buildTransferLedgerEntries,
  computeMetrics,
  nextMilestoneStatus,
  serializeStateExport,
} from './utils/ledger';
import { OnboardingData } from './utils/auth';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import {
  deleteDealFromCloud,
  deleteExpenseFromCloud,
  deleteRetainerFromCloud,
  loadCloudWorkspace,
  patchUserProfile,
  saveDealToCloud,
  saveExpenseToCloud,
  savePlatformToCloud,
  saveRetainerToCloud,
  seedStarterWorkspaceOnce,
  writeLedgerEntriesToCloud,
} from './services/firestoreSync';
import { AppWorkspaceView } from './components/AppWorkspaceView';
import { DealStudioView } from './components/DealStudioView';
import { LedgerView } from './components/LedgerView';
import { AttributionView } from './components/AttributionView';
import { CashflowView } from './components/CashflowView';
import { SettingsView } from './components/SettingsView';
import { LandingView } from './components/LandingView';
import { AuthGateView } from './components/AuthGateView';
import { OnboardingView } from './components/OnboardingView';
import { CommandPalette } from './components/CommandPalette';
import { AmbientGlassMotion } from './components/AmbientGlassMotion';
import {
  DrawerModal,
  PlatformsModal,
  TransferModal,
} from './components/WorkspaceModals';

const NAV_ITEMS: Array<{ id: ViewMode; label: string }> = [
  { id: 'app', label: 'Workspace' },
  { id: 'studio', label: 'Deal Studio' },
  { id: 'cashflow', label: 'Cashflow' },
  { id: 'ledger', label: 'Ledger' },
  { id: 'attribution', label: 'Attribution' },
];

const MOBILE_NAV_ITEMS: Array<{ id: ViewMode; label: string }> = [
  ...NAV_ITEMS,
  { id: 'settings', label: 'Settings' },
  { id: 'landing', label: 'Landing' },
];

const CURRENCIES: CurrencyCode[] = ['USD', 'GHS', 'EUR'];

function loadInitialState(): JutesState {
  try {
    const raw = localStorage.getItem(JUTES_STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<JutesState>;
    if (!parsed || !Array.isArray(parsed.deals) || !Array.isArray(parsed.platforms)) {
      return INITIAL_STATE;
    }
    return {
      ...INITIAL_STATE,
      ...parsed,
      ledger: Array.isArray(parsed.ledger) ? parsed.ledger : [],
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : INITIAL_EXPENSES,
      retainers: Array.isArray(parsed.retainers) ? parsed.retainers : INITIAL_RETAINERS,
    };
  } catch {
    return INITIAL_STATE;
  }
}

function JutesApp() {
  const {
    route,
    authReady,
    authStatus,
    authMode,
    firebaseUid,
    emailVerified,
    user,
    onboardingData,
    isWarping,
    navigate,
    updateUserProfile,
    updateOnboardingData,
    sendVerificationEmail,
    signOut,
  } = useAuth();
  const { theme, toggleTheme, reducedMotion, toggleReducedMotion } = useTheme();
  const [state, setState] = useState<JutesState>(loadInitialState);
  const [stageFilter, setStageFilter] = useState<'all' | DealStage>('all');
  const [selectedDealId, setSelectedDealId] = useState<string>(
    () => state.deals[0]?.id || 'deal-1',
  );
  const [attrChannel, setAttrChannel] = useState<'All' | ChannelName>('All');

  const [transferOpen, setTransferOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<'deal' | 'tax' | null>(null);
  const [platformsOpen, setPlatformsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [cashflowAction, setCashflowAction] = useState<'expense' | 'retainer' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const hydratedUidRef = useRef<string | null>(null);
  const canCloudSync = authMode === 'firebase' && Boolean(firebaseUid) && emailVerified;

  const cloudWarn = useCallback(() => {
    setNotice('Change saved locally. Cloud sync will retry on next update.');
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(JUTES_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in private browsing
    }
  }, [state]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 3400);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // Global Cmd/Ctrl+K command palette shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        if (route !== 'dashboard') return;
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [route]);

  // Hydrate Firestore workspace once per verified Firebase user
  useEffect(() => {
    if (authMode !== 'firebase' || !firebaseUid || !emailVerified) {
      if (authMode !== 'firebase') hydratedUidRef.current = null;
      return;
    }
    if (hydratedUidRef.current === firebaseUid) return;
    hydratedUidRef.current = firebaseUid;

    let cancelled = false;
    (async () => {
      try {
        await seedStarterWorkspaceOnce(
          firebaseUid,
          user?.email || 'creator@jutes.app',
          user?.name || 'Creator Studio',
          {
            taxPct: onboardingData.taxReservePct,
            mgrPct: onboardingData.managerSplitPct,
            defaultCurrency: onboardingData.defaultCurrency,
            platforms: { ...onboardingData.platforms },
            payoutConnected: onboardingData.payoutConnected,
            payoutRailLabel: onboardingData.payoutRailLabel,
          },
        );
        const cloud = await loadCloudWorkspace(firebaseUid);
        if (cancelled) return;
        setState((prev) => ({
          ...prev,
          currency: cloud.profile?.defaultCurrency ?? prev.currency,
          taxPct: cloud.profile?.taxPct ?? prev.taxPct,
          mgrPct: cloud.profile?.mgrPct ?? prev.mgrPct,
          transferOffsetUSD: cloud.profile?.transferOffsetUSD ?? prev.transferOffsetUSD,
          deals: cloud.deals.length > 0 ? cloud.deals : prev.deals,
          ledger: cloud.ledger,
          expenses: cloud.expenses,
          retainers: cloud.retainers,
          platforms: cloud.platforms.length > 0 ? cloud.platforms : prev.platforms,
        }));
        if (cloud.profile?.payoutRailLabel) {
          updateOnboardingData({
            payoutRailLabel: cloud.profile.payoutRailLabel,
            payoutConnected: cloud.profile.payoutConnected,
          });
        }
        setNotice('Cloud workspace synced.');
      } catch {
        // Error context logged inside handleFirestoreError
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    authMode,
    firebaseUid,
    emailVerified,
    user?.email,
    user?.name,
    onboardingData.taxReservePct,
    onboardingData.managerSplitPct,
    onboardingData.defaultCurrency,
    onboardingData.platforms,
    onboardingData.payoutConnected,
    onboardingData.payoutRailLabel,
    updateOnboardingData,
  ]);

  const metrics = useMemo(() => computeMetrics(state), [state]);

  // Guard protected /dashboard route when unauthenticated
  useEffect(() => {
    if (authReady && route === 'dashboard' && authStatus === 'unauthenticated') {
      navigate('auth', { replace: true });
      setNotice('Sign in to access your Creator Financial OS.');
    }
  }, [authReady, route, authStatus, navigate]);

  const handleSyncOnboarding = (data: OnboardingData) => {
    setState((prev) => ({
      ...prev,
      view: 'app',
      currency: data.defaultCurrency,
      taxPct: data.taxReservePct,
      mgrPct: data.managerSplitPct,
      platforms: prev.platforms.map((p) => {
        if (p.name === 'YouTube') return { ...p, connected: data.platforms.youtube };
        if (p.name === 'TikTok') return { ...p, connected: data.platforms.tiktok };
        if (p.name === 'Instagram') return { ...p, connected: data.platforms.instagram };
        return p;
      }),
    }));
    if (canCloudSync && firebaseUid) {
      patchUserProfile(firebaseUid, {
        defaultCurrency: data.defaultCurrency,
        taxPct: data.taxReservePct,
        mgrPct: data.managerSplitPct,
        payoutConnected: data.payoutConnected,
        payoutRailLabel: data.payoutRailLabel,
        onboardingCompleted: true,
      }).catch(cloudWarn);
    }
    setNotice('Onboarding complete. Welcome to your workspace.');
  };

  const handleSetView = (view: ViewMode) => {
    if (view === 'landing') {
      navigate('landing');
      setMobileMenuOpen(false);
      return;
    }
    setState((prev) => ({ ...prev, view }));
    if (route !== 'dashboard') {
      navigate('dashboard');
    }
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSetCurrency = (currency: CurrencyCode) => {
    setState((prev) => ({ ...prev, currency }));
  };

  const handleSetTimeframe = (timeframe: TimeWindow) => {
    setState((prev) => ({ ...prev, timeframe }));
  };

  const handleSetLedgerType = (ledgerType: 'income' | 'expenses') => {
    setState((prev) => ({ ...prev, ledgerType }));
  };

  const handleTogglePrivacy = () => {
    setState((prev) => ({ ...prev, privacyMasked: !prev.privacyMasked }));
  };

  const handleSetTaxPct = (taxPct: number) => {
    const clamped = Math.max(0, Math.min(40, Math.round(taxPct)));
    setState((prev) => ({ ...prev, taxPct: clamped }));
  };

  const handleSetMgrPct = (mgrPct: number) => {
    const clamped = Math.max(0, Math.min(25, Math.round(mgrPct)));
    setState((prev) => ({ ...prev, mgrPct: clamped }));
  };

  const handleInspectDeal = (dealId: string) => {
    setSelectedDealId(dealId);
    setStageFilter('all');
    handleSetView('studio');
  };

  const handleOpenChannelAttribution = (channel: ChannelName) => {
    setAttrChannel(channel);
    handleSetView('attribution');
  };

  const handleChangeDealStage = (dealId: string, stage: DealStage) => {
    const target = state.deals.find((d) => d.id === dealId);
    if (!target) return;
    const enteringSettled = target.stage !== 'settled' && stage === 'settled';
    const updatedDeal: BrandDeal = {
      ...target,
      stage,
      milestones:
        stage === 'settled'
          ? target.milestones.map((ms) => ({ ...ms, status: 'paid' as const }))
          : target.milestones,
    };
    const newEntries = enteringSettled
      ? buildSettlementLedgerEntries(target, state.taxPct, state.mgrPct)
      : [];
    setState((prev) => ({
      ...prev,
      deals: prev.deals.map((d) => (d.id === dealId ? updatedDeal : d)),
      ledger: enteringSettled ? [...newEntries, ...prev.ledger] : prev.ledger,
    }));
    if (canCloudSync && firebaseUid) {
      saveDealToCloud(firebaseUid, updatedDeal, false).catch(cloudWarn);
      if (newEntries.length) {
        writeLedgerEntriesToCloud(firebaseUid, newEntries).catch(cloudWarn);
      }
    }
  };

  const handleUpdateDeal = (
    dealId: string,
    patch: Pick<
      BrandDeal,
      'brand' | 'campaign' | 'invoiceNo' | 'amountUSD' | 'channel' | 'terms' | 'payoutDate'
    >,
  ) => {
    const target = state.deals.find((d) => d.id === dealId);
    if (!target) return;
    const updatedDeal = { ...target, ...patch };
    setState((prev) => ({
      ...prev,
      deals: prev.deals.map((d) => (d.id === dealId ? updatedDeal : d)),
    }));
    if (canCloudSync && firebaseUid) {
      saveDealToCloud(firebaseUid, updatedDeal, false).catch(cloudWarn);
    }
    setNotice(`Saved updates to ${patch.brand}.`);
  };

  const handleSaveInvoice = (
    dealId: string,
    invoiceDetails: InvoiceDetails,
    syncedAmountUSD?: number,
    updatedDueDate?: string,
  ) => {
    const target = state.deals.find((d) => d.id === dealId);
    if (!target) return;
    const updatedDeal: BrandDeal = {
      ...target,
      invoiceDetails,
      ...(typeof syncedAmountUSD === 'number' && syncedAmountUSD > 0
        ? { amountUSD: syncedAmountUSD }
        : {}),
      ...(updatedDueDate ? { payoutDate: updatedDueDate } : {}),
    };
    setState((prev) => ({
      ...prev,
      deals: prev.deals.map((d) => (d.id === dealId ? updatedDeal : d)),
    }));
    if (canCloudSync && firebaseUid) {
      saveDealToCloud(firebaseUid, updatedDeal, false).catch(cloudWarn);
    }
    setNotice(
      syncedAmountUSD !== undefined
        ? `Saved ${target.invoiceNo} and synced total across workspace.`
        : `Saved invoice details for ${target.invoiceNo}.`,
    );
  };

  const handleDeleteDeal = (dealId: string) => {
    const deleted = state.deals.find((d) => d.id === dealId);
    setState((prev) => {
      const remaining = prev.deals.filter((d) => d.id !== dealId);
      if (selectedDealId === dealId) {
        setSelectedDealId(remaining[0]?.id || '');
      }
      return {
        ...prev,
        deals: remaining,
      };
    });
    if (canCloudSync && firebaseUid) {
      deleteDealFromCloud(firebaseUid, dealId).catch(cloudWarn);
    }
    if (deleted) {
      setNotice(`Deleted ${deleted.brand} from pipeline.`);
    }
  };

  const mutateDealAndSync = (dealId: string, updater: (deal: BrandDeal) => BrandDeal) => {
    const target = state.deals.find((d) => d.id === dealId);
    if (!target) return;
    const updatedDeal = updater(target);
    setState((prev) => ({
      ...prev,
      deals: prev.deals.map((d) => (d.id === dealId ? updatedDeal : d)),
    }));
    if (canCloudSync && firebaseUid) {
      saveDealToCloud(firebaseUid, updatedDeal, false).catch(cloudWarn);
    }
  };

  const handleToggleDeliverable = (dealId: string, deliverableId: string) => {
    mutateDealAndSync(dealId, (d) => ({
      ...d,
      deliverables: d.deliverables.map((item) =>
        item.id === deliverableId ? { ...item, done: !item.done } : item,
      ),
    }));
  };

  const handleAddDeliverable = (dealId: string, label: string) => {
    const newId = `deliv-${Date.now()}`;
    mutateDealAndSync(dealId, (d) => ({
      ...d,
      deliverables: [...d.deliverables, { id: newId, label, done: false }],
    }));
  };

  const handleUpdateDeliverable = (
    dealId: string,
    deliverableId: string,
    label: string,
  ) => {
    mutateDealAndSync(dealId, (d) => ({
      ...d,
      deliverables: d.deliverables.map((item) =>
        item.id === deliverableId ? { ...item, label } : item,
      ),
    }));
  };

  const handleDeleteDeliverable = (dealId: string, deliverableId: string) => {
    mutateDealAndSync(dealId, (d) => ({
      ...d,
      deliverables: d.deliverables.filter((item) => item.id !== deliverableId),
    }));
  };

  const handleCycleMilestone = (dealId: string, milestoneId: string) => {
    mutateDealAndSync(dealId, (d) => ({
      ...d,
      milestones: d.milestones.map((ms) =>
        ms.id === milestoneId
          ? { ...ms, status: nextMilestoneStatus(ms.status) }
          : ms,
      ),
    }));
  };

  const handleAddMilestone = (dealId: string, label: string, pct: number) => {
    const newId = `ms-${Date.now()}`;
    mutateDealAndSync(dealId, (d) => ({
      ...d,
      milestones: [...d.milestones, { id: newId, label, pct, status: 'scheduled' }],
    }));
  };

  const handleUpdateMilestone = (
    dealId: string,
    milestoneId: string,
    label: string,
    pct: number,
  ) => {
    mutateDealAndSync(dealId, (d) => ({
      ...d,
      milestones: d.milestones.map((ms) =>
        ms.id === milestoneId ? { ...ms, label, pct } : ms,
      ),
    }));
  };

  const handleDeleteMilestone = (dealId: string, milestoneId: string) => {
    mutateDealAndSync(dealId, (d) => ({
      ...d,
      milestones: d.milestones.filter((ms) => ms.id !== milestoneId),
    }));
  };

  const handleSettleDeal = (dealId: string) => {
    const deal = state.deals.find((d) => d.id === dealId);
    if (!deal || deal.stage === 'settled') return;
    handleChangeDealStage(dealId, 'settled');
    setNotice(`${deal.brand} settled and logged to Ledger.`);
  };

  const handleCreateDeal = (input: {
    brand: string;
    amountUSD: number;
    stage: DealStage;
    terms: PaymentTerms;
    channel: ChannelName;
    payoutDate: string;
  }) => {
    const newId = `deal-${Date.now()}`;
    const invoiceNum = `INV-2026-0${Math.max(88, 84 + state.deals.length)}`;
    const newDeal: BrandDeal = {
      id: newId,
      invoiceNo: invoiceNum,
      brand: input.brand,
      campaign: `${input.channel} Creator Sponsorship`,
      amountUSD: input.amountUSD,
      stage: input.stage,
      terms: input.terms,
      payoutDate: input.payoutDate,
      channel: input.channel,
      views: '240K',
      deliverables: [
        {
          id: `${newId}-d1`,
          label: `Primary ${input.channel} Sponsored Integration`,
          done: input.stage === 'settled',
        },
        {
          id: `${newId}-d2`,
          label: '30-Day Link & Usage Attribution',
          done: input.stage === 'settled',
        },
      ],
      milestones: [
        {
          id: `${newId}-m1`,
          label: `100% ${input.terms} Settlement`,
          pct: 100,
          status: input.stage === 'settled' ? 'paid' : 'scheduled',
        },
      ],
    };

    const entries =
      input.stage === 'settled'
        ? buildSettlementLedgerEntries(newDeal, state.taxPct, state.mgrPct)
        : [];
    setState((prev) => ({
      ...prev,
      deals: [newDeal, ...prev.deals],
      ledger: entries.length ? [...entries, ...prev.ledger] : prev.ledger,
    }));
    if (canCloudSync && firebaseUid) {
      saveDealToCloud(firebaseUid, newDeal, true).catch(cloudWarn);
      if (entries.length) {
        writeLedgerEntriesToCloud(firebaseUid, entries).catch(cloudWarn);
      }
    }
    setSelectedDealId(newId);
    setNotice(
      input.stage === 'settled'
        ? `${input.brand} added and logged to Ledger.`
        : `${input.brand} added to pipeline.`,
    );
  };

  const handleExecuteTransfer = (usdAmount: number, rail: string) => {
    const entries = buildTransferLedgerEntries(usdAmount, rail);
    const nextOffset = state.transferOffsetUSD + usdAmount;
    setState((prev) => ({
      ...prev,
      transferOffsetUSD: prev.transferOffsetUSD + usdAmount,
      ledger: [...entries, ...prev.ledger],
    }));
    if (canCloudSync && firebaseUid) {
      patchUserProfile(firebaseUid, { transferOffsetUSD: nextOffset }).catch(cloudWarn);
      writeLedgerEntriesToCloud(firebaseUid, entries).catch(cloudWarn);
    }
    setNotice(`Transfer sent via ${rail}.`);
  };

  const handleTogglePlatform = (channel: ChannelName) => {
    const connectedCount = state.platforms.filter((p) => p.connected).length;
    const target = state.platforms.find((p) => p.name === channel);
    if (!target || (target.connected && connectedCount <= 1)) return;
    const updated = { ...target, connected: !target.connected };
    setState((prev) => ({
      ...prev,
      platforms: prev.platforms.map((p) => (p.name === channel ? updated : p)),
    }));
    if (canCloudSync && firebaseUid) {
      savePlatformToCloud(firebaseUid, updated).catch(cloudWarn);
    }
  };

  // Operating Expenses CRUD
  const handleCreateExpense = (
    input: Omit<OperatingExpense, 'id'>,
    logToLedger: boolean,
  ) => {
    const newExp: OperatingExpense = { id: `exp-${Date.now()}`, ...input };
    const entry = logToLedger ? buildExpenseLedgerEntry(newExp) : null;
    setState((prev) => ({
      ...prev,
      expenses: [newExp, ...prev.expenses],
      ledger: entry ? [entry, ...prev.ledger] : prev.ledger,
    }));
    if (canCloudSync && firebaseUid) {
      saveExpenseToCloud(firebaseUid, newExp, true).catch(cloudWarn);
      if (entry) writeLedgerEntriesToCloud(firebaseUid, [entry]).catch(cloudWarn);
    }
    setNotice(
      logToLedger
        ? `Logged ${newExp.vendor} expense and Ledger debit.`
        : `Logged ${newExp.vendor} expense.`,
    );
  };

  const handleUpdateExpense = (id: string, input: Omit<OperatingExpense, 'id'>) => {
    const updated: OperatingExpense = { id, ...input };
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.map((e) => (e.id === id ? updated : e)),
    }));
    if (canCloudSync && firebaseUid) {
      saveExpenseToCloud(firebaseUid, updated, false).catch(cloudWarn);
    }
    setNotice(`Updated expense: ${updated.vendor}.`);
  };

  const handleDeleteExpense = (id: string) => {
    const target = state.expenses.find((e) => e.id === id);
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((e) => e.id !== id),
    }));
    if (canCloudSync && firebaseUid) {
      deleteExpenseFromCloud(firebaseUid, id).catch(cloudWarn);
    }
    if (target) setNotice(`Deleted expense: ${target.vendor}.`);
  };

  // Recurring Retainers CRUD
  const handleCreateRetainer = (input: Omit<RecurringRetainer, 'id'>) => {
    const newRet: RecurringRetainer = { id: `ret-${Date.now()}`, ...input };
    setState((prev) => ({
      ...prev,
      retainers: [newRet, ...prev.retainers],
    }));
    if (canCloudSync && firebaseUid) {
      saveRetainerToCloud(firebaseUid, newRet, true).catch(cloudWarn);
    }
    setNotice(`Added ${newRet.brand} retainer.`);
  };

  const handleUpdateRetainer = (id: string, input: Omit<RecurringRetainer, 'id'>) => {
    const updated: RecurringRetainer = { id, ...input };
    setState((prev) => ({
      ...prev,
      retainers: prev.retainers.map((r) => (r.id === id ? updated : r)),
    }));
    if (canCloudSync && firebaseUid) {
      saveRetainerToCloud(firebaseUid, updated, false).catch(cloudWarn);
    }
    setNotice(`Updated ${updated.brand} retainer.`);
  };

  const handleDeleteRetainer = (id: string) => {
    const target = state.retainers.find((r) => r.id === id);
    setState((prev) => ({
      ...prev,
      retainers: prev.retainers.filter((r) => r.id !== id),
    }));
    if (canCloudSync && firebaseUid) {
      deleteRetainerFromCloud(firebaseUid, id).catch(cloudWarn);
    }
    if (target) setNotice(`Deleted ${target.brand} retainer.`);
  };

  const handleToggleRetainerStatus = (id: string) => {
    const target = state.retainers.find((r) => r.id === id);
    if (!target) return;
    const updated: RecurringRetainer = {
      ...target,
      status: target.status === 'active' ? 'paused' : 'active',
    };
    setState((prev) => ({
      ...prev,
      retainers: prev.retainers.map((r) => (r.id === id ? updated : r)),
    }));
    if (canCloudSync && firebaseUid) {
      saveRetainerToCloud(firebaseUid, updated, false).catch(cloudWarn);
    }
    setNotice(`${updated.brand} retainer ${updated.status === 'active' ? 'resumed' : 'paused'}.`);
  };

  const handleRecordRetainerPayout = (id: string) => {
    const target = state.retainers.find((r) => r.id === id);
    if (!target) return;
    const entries = buildRetainerLedgerEntries(target, state.taxPct, state.mgrPct);
    const nextDate = advanceRetainerDate(target.nextBillingDate, target.cadence);
    const updated: RecurringRetainer = { ...target, nextBillingDate: nextDate };
    setState((prev) => ({
      ...prev,
      retainers: prev.retainers.map((r) => (r.id === id ? updated : r)),
      ledger: [...entries, ...prev.ledger],
    }));
    if (canCloudSync && firebaseUid) {
      saveRetainerToCloud(firebaseUid, updated, false).catch(cloudWarn);
      writeLedgerEntriesToCloud(firebaseUid, entries).catch(cloudWarn);
    }
    setNotice(`Recorded ${target.brand} payout. Next billing: ${nextDate}.`);
  };

  // Profile & Financial Settings
  const handleSaveDisplayName = async (displayName: string) => {
    const res = await updateUserProfile({ name: displayName });
    if (res.ok && canCloudSync && firebaseUid) {
      patchUserProfile(firebaseUid, { displayName }).catch(cloudWarn);
    }
    return res;
  };

  const handleSaveFinancialSettings = (settings: {
    taxPct: number;
    mgrPct: number;
    currency: CurrencyCode;
    payoutRailLabel: string;
  }) => {
    setState((prev) => ({
      ...prev,
      taxPct: settings.taxPct,
      mgrPct: settings.mgrPct,
      currency: settings.currency,
    }));
    updateOnboardingData({
      taxReservePct: settings.taxPct,
      managerSplitPct: settings.mgrPct,
      defaultCurrency: settings.currency,
      payoutRailLabel: settings.payoutRailLabel,
    });
    if (canCloudSync && firebaseUid) {
      patchUserProfile(firebaseUid, {
        taxPct: settings.taxPct,
        mgrPct: settings.mgrPct,
        defaultCurrency: settings.currency,
        payoutRailLabel: settings.payoutRailLabel,
      }).catch(cloudWarn);
    }
    setNotice('Default splits and currency saved.');
  };

  const handleExportJson = () => {
    const json = serializeStateExport(state);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `jutes-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setNotice('Workspace backup exported as JSON.');
  };

  const handleResetDemoData = () => {
    setState((prev) => ({
      ...INITIAL_STATE,
      view: prev.view,
    }));
    setStageFilter('all');
    setSelectedDealId(INITIAL_STATE.deals[0].id);
    setAttrChannel('All');
    setNotice('Starter data restored.');
  };

  const warpLayer = isWarping ? (
    <div
      aria-hidden="true"
      className="jutes-warp-overlay fixed inset-0 z-[100] pointer-events-none"
    />
  ) : null;

  if (route === 'auth') {
    return (
      <>
        <AuthGateView
          onAuthComplete={(destination, email) => {
            setState((prev) => ({ ...prev, view: 'app' }));
            if (destination === 'onboarding') {
              setNotice(`Welcome ${email} — let's configure your creator splits.`);
            } else {
              setNotice('Signed in to Jutes Creator OS.');
            }
          }}
        />
        {warpLayer}
        {notice && (
          <div
            role="status"
            aria-live="polite"
            className="print-hide fixed bottom-5 right-5 z-50 jutes-glass rounded-full px-4 py-2.5 text-xs font-medium text-slate-900 dark:text-white shadow-xl"
          >
            {notice}
          </div>
        )}
      </>
    );
  }

  if (route === 'onboarding') {
    return (
      <>
        <OnboardingView onFinishOnboarding={handleSyncOnboarding} />
        {warpLayer}
        {notice && (
          <div
            role="status"
            aria-live="polite"
            className="print-hide fixed bottom-5 right-5 z-50 jutes-glass rounded-full px-4 py-2.5 text-xs font-medium text-slate-900 dark:text-white shadow-xl"
          >
            {notice}
          </div>
        )}
      </>
    );
  }

  if (route === 'landing') {
    return (
      <div className="min-h-screen jutes-fluted-backdrop text-slate-900 dark:text-[#F2F4F8] selection:bg-[#FF1E7A] selection:text-white">
        <AmbientGlassMotion />
        <header className="sticky top-0 z-40 px-3 sm:px-6 pt-3 pb-2">
          <div className="max-w-[1260px] mx-auto jutes-glass rounded-full px-3 sm:px-4 py-1.5 flex items-center justify-between gap-2 sm:gap-4">
            <button
              type="button"
              onClick={() => navigate('landing')}
              className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full hover:bg-slate-900/[0.05] dark:hover:bg-white/5 transition-colors min-h-[40px] shrink-0 whitespace-nowrap cursor-pointer active:scale-[0.97]"
            >
              <img
                src="/assets/aistudio/Jutes_icon_c77e3998.jpeg"
                alt="Jutes icon"
                className="w-7 h-7 rounded-[8px] object-cover border border-slate-900/10 dark:border-white/15 shrink-0"
                referrerPolicy="no-referrer"
              />
              <span className="font-display font-bold text-base tracking-tight text-slate-900 dark:text-white">
                Jutes
              </span>
            </button>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
                className="w-9 h-9 rounded-full bg-slate-900/[0.06] hover:bg-slate-900/[0.12] dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-zinc-200 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-all active:scale-95 shrink-0 cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => navigate('onboarding', { step: 2 })}
                className="hidden sm:inline-flex px-3.5 py-2 rounded-full text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-900/[0.06] dark:text-zinc-200 dark:hover:text-white dark:hover:bg-white/10 min-h-[38px] items-center transition-colors cursor-pointer"
              >
                Onboarding
              </button>
              {authStatus === 'authenticated' ? (
                <button
                  type="button"
                  onClick={() => {
                    setState((prev) => ({ ...prev, view: 'app' }));
                    navigate('dashboard');
                  }}
                  className="px-4 py-2 rounded-full bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-[#070709] dark:hover:bg-zinc-200 text-xs font-semibold min-h-[38px] transition-all active:scale-[0.97] whitespace-nowrap cursor-pointer"
                >
                  Dashboard
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => navigate('auth')}
                    className="px-3.5 py-2 rounded-full text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-900/[0.06] dark:text-zinc-200 dark:hover:text-white dark:hover:bg-white/10 min-h-[38px] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('auth')}
                    className="jutes-cta-gradient px-4 py-2 rounded-full text-white text-xs font-semibold min-h-[38px] whitespace-nowrap cursor-pointer"
                  >
                    Get Started →
                  </button>
                </>
              )}
            </div>
          </div>
        </header>

        <LandingView
          state={state}
          metrics={metrics}
          onSwitchView={handleSetView}
          onSetTaxPct={handleSetTaxPct}
          onSetMgrPct={handleSetMgrPct}
          isAuthenticated={authStatus === 'authenticated'}
          onOpenAuth={() => navigate('auth')}
          onOpenOnboarding={() => navigate('onboarding', { step: 2 })}
        />
        {warpLayer}
      </div>
    );
  }

  return (
    <div className="min-h-screen jutes-fluted-backdrop text-slate-900 dark:text-[#F2F4F8] selection:bg-[#FF1E7A] selection:text-white">
      <AmbientGlassMotion />
      {/* Sticky Single-Row Top Bar */}
      <header className="sticky top-0 z-40 px-3 sm:px-6 pt-3 pb-2">
        <div className="max-w-[1260px] mx-auto jutes-glass rounded-full px-2.5 sm:px-4 py-1.5 flex items-center justify-between gap-2 sm:gap-4">
          {/* Brand Zone */}
          <button
            type="button"
            onClick={() => handleSetView('app')}
            className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full hover:bg-slate-900/[0.05] dark:hover:bg-white/5 transition-all active:scale-[0.97] min-h-[40px] shrink-0 whitespace-nowrap cursor-pointer"
          >
            <img
              src="/assets/aistudio/Jutes_icon_c77e3998.jpeg"
              alt="Jutes icon"
              className="w-7 h-7 rounded-[8px] object-cover border border-slate-900/10 dark:border-white/15 shrink-0"
              referrerPolicy="no-referrer"
            />
            <span className="font-display font-bold text-base tracking-tight text-slate-900 dark:text-white">
              Jutes
            </span>
          </button>

          {/* View Switcher Navigation (Desktop) */}
          <nav
            aria-label="Primary views"
            className="hidden md:flex items-center gap-1 py-0.5 min-w-0"
          >
            {NAV_ITEMS.map((item) => {
              const active = state.view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSetView(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`px-3.5 py-2 rounded-full text-xs font-semibold transition-all active:scale-[0.97] min-h-[38px] whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white shadow-sm dark:bg-white dark:text-[#070709]'
                      : 'text-slate-700 hover:text-slate-900 hover:bg-slate-900/[0.06] dark:text-zinc-200 dark:hover:text-white dark:hover:bg-white/10'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Currency, Privacy, Theme, Command, Settings & Mobile Menu Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Open quick command menu"
              title="Quick menu (Cmd+K)"
              className="w-10 h-10 md:w-9 md:h-9 rounded-full bg-slate-900/[0.06] hover:bg-slate-900/[0.12] dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-zinc-200 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-all active:scale-95 shrink-0 cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="w-10 h-10 md:w-9 md:h-9 rounded-full bg-slate-900/[0.06] hover:bg-slate-900/[0.12] dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-zinc-200 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-all active:scale-95 shrink-0 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={handleTogglePrivacy}
              aria-label={state.privacyMasked ? 'Show monetary figures' : 'Mask monetary figures'}
              aria-pressed={state.privacyMasked}
              title={state.privacyMasked ? 'Show amounts' : 'Hide amounts'}
              className="w-10 h-10 md:w-9 md:h-9 rounded-full bg-slate-900/[0.06] hover:bg-slate-900/[0.12] dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-zinc-200 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-all active:scale-95 shrink-0 cursor-pointer"
            >
              {state.privacyMasked ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>

            <div
              className="hidden sm:flex items-center bg-slate-900/[0.06] dark:bg-[#070709]/90 border border-slate-900/10 dark:border-white/15 rounded-full p-0.5"
              role="group"
              aria-label="Display currency"
            >
              {CURRENCIES.map((c) => {
                const active = state.currency === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => handleSetCurrency(c)}
                    aria-pressed={active}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-mono-ledger font-semibold min-h-[30px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-[#070709]'
                        : 'text-slate-700 hover:text-slate-900 dark:text-zinc-200 dark:hover:text-white'
                    }`}
                  >
                    {c}
                  </button>
                );
              })}
            </div>

            <div className="relative sm:hidden">
              <select
                aria-label="Select currency"
                value={state.currency}
                onChange={(e) => handleSetCurrency(e.target.value as CurrencyCode)}
                className="appearance-none bg-white/90 dark:bg-[#070709]/90 border border-slate-900/15 dark:border-white/15 rounded-full pl-3 pr-7 py-2 text-[11px] font-mono-ledger font-semibold text-slate-900 dark:text-white min-h-[40px] cursor-pointer"
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="w-3.5 h-3.5 text-slate-600 dark:text-zinc-300 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
            </div>

            <button
              type="button"
              onClick={() => handleSetView('settings')}
              aria-label="Open Account and Split Settings"
              aria-current={state.view === 'settings' ? 'page' : undefined}
              title="Settings"
              className={`hidden md:flex w-9 h-9 rounded-full items-center justify-center transition-all active:scale-95 shrink-0 cursor-pointer ${
                state.view === 'settings'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-[#070709]'
                  : 'bg-slate-900/[0.06] hover:bg-slate-900/[0.12] dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-zinc-200 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => void signOut()}
              aria-label="Sign out"
              title="Sign out"
              className="hidden md:flex w-9 h-9 rounded-full bg-slate-900/[0.06] hover:bg-slate-900/[0.12] dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-zinc-200 hover:text-slate-900 dark:hover:text-white items-center justify-center transition-all active:scale-95 shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden w-10 h-10 rounded-full bg-slate-900 text-white dark:bg-white dark:text-[#070709] flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-transform"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden max-w-[1260px] mx-auto mt-2 jutes-glass rounded-[22px] p-2 grid grid-cols-2 gap-1.5 jutes-view-enter"
          >
            {MOBILE_NAV_ITEMS.map((item, idx) => {
              const active = state.view === item.id;
              const isLastOdd =
                idx === MOBILE_NAV_ITEMS.length - 1 && MOBILE_NAV_ITEMS.length % 2 === 1;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSetView(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`px-3 py-3 rounded-[14px] text-xs font-semibold min-h-[44px] text-center transition-colors cursor-pointer ${
                    isLastOdd ? 'col-span-2' : ''
                  } ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-[#070709]'
                      : 'text-slate-700 hover:text-slate-900 bg-slate-900/[0.04] dark:text-zinc-200 dark:hover:text-white dark:bg-white/[0.04]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                void signOut();
              }}
              className="col-span-2 px-3 py-3 rounded-[14px] text-xs font-semibold min-h-[44px] text-center transition-colors cursor-pointer text-rose-700 dark:text-rose-200 bg-rose-500/10 border border-rose-500/25 dark:bg-rose-500/12 dark:border-rose-400/25 inline-flex items-center justify-center gap-2"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </nav>
        )}
      </header>

      {/* Non-blocking email verification banner for unverified Firebase accounts */}
      {authMode === 'firebase' && !emailVerified && (
        <div className="max-w-[1260px] mx-auto px-3 sm:px-6 pt-1">
          <div className="rounded-[18px] bg-amber-500/12 border border-amber-500/35 dark:border-amber-400/35 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-100">
            <span className="inline-flex items-center gap-2">
              <MailWarning className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0" aria-hidden="true" />
              <span>Verify your email address to enable cloud sync across devices.</span>
            </span>
            <button
              type="button"
              onClick={() => {
                void sendVerificationEmail().then((res) =>
                  setNotice(
                    res.ok
                      ? 'Verification email sent. Check your inbox.'
                      : res.error || 'Could not send verification email.',
                  ),
                );
              }}
              className="px-3 py-1 rounded-full bg-amber-500/20 hover:bg-amber-500/30 border border-amber-600/30 dark:border-amber-300/40 font-semibold text-amber-950 dark:text-amber-50 cursor-pointer"
            >
              Resend Verification
            </button>
          </div>
        </div>
      )}

      {/* Active View with GPU-composited transition */}
      <div key={state.view} className="jutes-view-enter">
      {state.view === 'app' && (
        <AppWorkspaceView
          state={state}
          metrics={metrics}
          onSetTimeframe={handleSetTimeframe}
          onSetLedgerType={handleSetLedgerType}
          onTogglePrivacy={handleTogglePrivacy}
          onOpenTransfer={() => setTransferOpen(true)}
          onOpenNewDeal={() => setDrawerMode('deal')}
          onOpenTaxVault={() => setDrawerMode('tax')}
          onOpenPlatforms={() => setPlatformsOpen(true)}
          onInspectDeal={handleInspectDeal}
          onOpenChannelAttribution={handleOpenChannelAttribution}
          onSwitchView={handleSetView}
          onExportJson={handleExportJson}
          onResetDemoData={handleResetDemoData}
        />
      )}

      {state.view === 'studio' && (
        <DealStudioView
          state={state}
          stageFilter={stageFilter}
          selectedDealId={selectedDealId}
          onSetStageFilter={setStageFilter}
          onSelectDeal={setSelectedDealId}
          onChangeDealStage={handleChangeDealStage}
          onUpdateDeal={handleUpdateDeal}
          onDeleteDeal={handleDeleteDeal}
          onToggleDeliverable={handleToggleDeliverable}
          onAddDeliverable={handleAddDeliverable}
          onUpdateDeliverable={handleUpdateDeliverable}
          onDeleteDeliverable={handleDeleteDeliverable}
          onCycleMilestone={handleCycleMilestone}
          onAddMilestone={handleAddMilestone}
          onUpdateMilestone={handleUpdateMilestone}
          onDeleteMilestone={handleDeleteMilestone}
          onSettleDeal={handleSettleDeal}
          onSaveInvoice={handleSaveInvoice}
          onNotify={setNotice}
          senderName={user?.name || 'Jackson Digital Studio'}
          senderEmail={user?.email || 'billing@jacksondigital.co'}
          payoutRailLabel={onboardingData.payoutRailLabel || 'Bank Account •••• 2644'}
          onOpenNewDeal={() => setDrawerMode('deal')}
          onOpenTaxVault={() => setDrawerMode('tax')}
        />
      )}

      {state.view === 'ledger' && (
        <LedgerView
          state={state}
          onOpenDealInStudio={handleInspectDeal}
          onGoToStudio={() => handleSetView('studio')}
          onOpenTransfer={() => setTransferOpen(true)}
          onExportJson={handleExportJson}
          onResetDemoData={handleResetDemoData}
        />
      )}

      {state.view === 'attribution' && (
        <AttributionView
          state={state}
          activeChannel={attrChannel}
          onSetChannel={setAttrChannel}
          onOpenDealInStudio={handleInspectDeal}
        />
      )}

      {state.view === 'cashflow' && (
        <CashflowView
          state={state}
          initialAction={cashflowAction}
          onConsumeInitialAction={() => setCashflowAction(null)}
          onOpenDealInStudio={handleInspectDeal}
          onCreateExpense={handleCreateExpense}
          onUpdateExpense={handleUpdateExpense}
          onDeleteExpense={handleDeleteExpense}
          onCreateRetainer={handleCreateRetainer}
          onUpdateRetainer={handleUpdateRetainer}
          onDeleteRetainer={handleDeleteRetainer}
          onToggleRetainerStatus={handleToggleRetainerStatus}
          onRecordRetainerPayout={handleRecordRetainerPayout}
        />
      )}

      {state.view === 'settings' && (
        <SettingsView
          state={state}
          payoutRailLabel={onboardingData.payoutRailLabel}
          onSaveFinancialSettings={handleSaveFinancialSettings}
          onSaveDisplayName={handleSaveDisplayName}
          onExportJson={handleExportJson}
          onResetDemoData={handleResetDemoData}
        />
      )}

      {state.view === 'landing' && (
        <LandingView
          state={state}
          metrics={metrics}
          onSwitchView={handleSetView}
          onSetTaxPct={handleSetTaxPct}
          onSetMgrPct={handleSetMgrPct}
        />
      )}
      </div>

      {/* Modals */}
      <TransferModal
        open={transferOpen}
        state={state}
        metrics={metrics}
        onClose={() => setTransferOpen(false)}
        onExecuteTransfer={handleExecuteTransfer}
      />

      <DrawerModal
        mode={drawerMode}
        state={state}
        metrics={metrics}
        onChangeMode={(m) => setDrawerMode(m)}
        onClose={() => setDrawerMode(null)}
        onCreateDeal={handleCreateDeal}
        onSetTaxPct={handleSetTaxPct}
        onSetMgrPct={handleSetMgrPct}
      />

      <PlatformsModal
        open={platformsOpen}
        state={state}
        onClose={() => setPlatformsOpen(false)}
        onTogglePlatform={handleTogglePlatform}
      />

      <CommandPalette
        open={commandOpen}
        privacyMasked={state.privacyMasked}
        theme={theme}
        reducedMotion={reducedMotion}
        onClose={() => setCommandOpen(false)}
        onNavigate={handleSetView}
        onNewDeal={() => setDrawerMode('deal')}
        onLogExpense={() => {
          setCashflowAction('expense');
          handleSetView('cashflow');
        }}
        onAddRetainer={() => {
          setCashflowAction('retainer');
          handleSetView('cashflow');
        }}
        onOpenTransfer={() => setTransferOpen(true)}
        onTogglePrivacy={handleTogglePrivacy}
        onToggleTheme={() => {
          toggleTheme();
          setNotice(`Switched to ${theme === 'dark' ? 'light' : 'dark'} mode.`);
        }}
        onToggleMotion={() => {
          toggleReducedMotion();
          setNotice(reducedMotion ? 'Full motion restored.' : 'Reduced motion enabled.');
        }}
        onExportJson={handleExportJson}
        onSignOut={() => void signOut()}
      />

      {warpLayer}

      {/* Quiet Feedback Toast */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="print-hide fixed bottom-5 right-5 z-50 jutes-glass rounded-full px-4 py-2.5 text-xs font-medium text-slate-900 dark:text-white shadow-xl"
        >
          {notice}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <JutesApp />
      </AuthProvider>
    </ThemeProvider>
  );
}
