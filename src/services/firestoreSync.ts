import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BrandDeal,
  CurrencyCode,
  INITIAL_DEALS,
  INITIAL_PLATFORMS,
  LedgerEntry,
  OperatingExpense,
  PlatformMetric,
  RecurringRetainer,
} from '../types/jutes';

export interface CloudUserProfile {
  ownerId: string;
  email: string;
  displayName: string;
  defaultCurrency: CurrencyCode;
  taxPct: number;
  mgrPct: number;
  transferOffsetUSD: number;
  onboardingCompleted: boolean;
  payoutConnected: boolean;
  payoutRailLabel: string;
  seededDemo: boolean;
}

export interface LoadedCloudWorkspace {
  profile: CloudUserProfile | null;
  deals: BrandDeal[];
  ledger: LedgerEntry[];
  expenses: OperatingExpense[];
  retainers: RecurringRetainer[];
  platforms: PlatformMetric[];
}

function safeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 100);
  return cleaned || `doc-${Date.now()}`;
}

export async function loadUserProfile(userId: string): Promise<CloudUserProfile | null> {
  const path = `users/${userId}`;
  try {
    const snap = await getDoc(doc(db, 'users', userId));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      ownerId: String(d.ownerId || userId),
      email: String(d.email || ''),
      displayName: String(d.displayName || 'Creator Studio'),
      defaultCurrency: (d.defaultCurrency as CurrencyCode) || 'USD',
      taxPct: Number(d.taxPct ?? 25),
      mgrPct: Number(d.mgrPct ?? 15),
      transferOffsetUSD: Number(d.transferOffsetUSD ?? 0),
      onboardingCompleted: Boolean(d.onboardingCompleted),
      payoutConnected: Boolean(d.payoutConnected),
      payoutRailLabel: String(d.payoutRailLabel || 'Bank Account •••• 2644'),
      seededDemo: Boolean(d.seededDemo),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function upsertUserProfile(
  userId: string,
  profile: Omit<CloudUserProfile, 'ownerId'>,
  isNewDoc: boolean,
): Promise<void> {
  const path = `users/${userId}`;
  try {
    const ref = doc(db, 'users', userId);
    if (isNewDoc) {
      await setDoc(ref, {
        ownerId: userId,
        email: profile.email.slice(0, 160),
        displayName: profile.displayName.slice(0, 80) || 'Creator Studio',
        defaultCurrency: profile.defaultCurrency,
        taxPct: Math.max(0, Math.min(40, Math.round(profile.taxPct))),
        mgrPct: Math.max(0, Math.min(25, Math.round(profile.mgrPct))),
        transferOffsetUSD: Math.max(0, profile.transferOffsetUSD),
        onboardingCompleted: Boolean(profile.onboardingCompleted),
        payoutConnected: Boolean(profile.payoutConnected),
        payoutRailLabel: (profile.payoutRailLabel || 'Bank Account •••• 2644').slice(0, 80),
        seededDemo: Boolean(profile.seededDemo),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        email: profile.email.slice(0, 160),
        displayName: profile.displayName.slice(0, 80) || 'Creator Studio',
        defaultCurrency: profile.defaultCurrency,
        taxPct: Math.max(0, Math.min(40, Math.round(profile.taxPct))),
        mgrPct: Math.max(0, Math.min(25, Math.round(profile.mgrPct))),
        transferOffsetUSD: Math.max(0, profile.transferOffsetUSD),
        onboardingCompleted: Boolean(profile.onboardingCompleted),
        payoutConnected: Boolean(profile.payoutConnected),
        payoutRailLabel: (profile.payoutRailLabel || 'Bank Account •••• 2644').slice(0, 80),
        seededDemo: Boolean(profile.seededDemo),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNewDoc ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function patchUserProfile(
  userId: string,
  patch: Partial<Omit<CloudUserProfile, 'ownerId'>>,
): Promise<void> {
  const path = `users/${userId}`;
  try {
    const cleanPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.email !== undefined) cleanPatch.email = patch.email.slice(0, 160);
    if (patch.displayName !== undefined)
      cleanPatch.displayName = (patch.displayName.trim() || 'Creator Studio').slice(0, 80);
    if (patch.defaultCurrency !== undefined) cleanPatch.defaultCurrency = patch.defaultCurrency;
    if (patch.taxPct !== undefined)
      cleanPatch.taxPct = Math.max(0, Math.min(40, Math.round(patch.taxPct)));
    if (patch.mgrPct !== undefined)
      cleanPatch.mgrPct = Math.max(0, Math.min(25, Math.round(patch.mgrPct)));
    if (patch.transferOffsetUSD !== undefined)
      cleanPatch.transferOffsetUSD = Math.max(0, patch.transferOffsetUSD);
    if (patch.onboardingCompleted !== undefined)
      cleanPatch.onboardingCompleted = Boolean(patch.onboardingCompleted);
    if (patch.payoutConnected !== undefined)
      cleanPatch.payoutConnected = Boolean(patch.payoutConnected);
    if (patch.payoutRailLabel !== undefined)
      cleanPatch.payoutRailLabel = patch.payoutRailLabel.slice(0, 80);
    if (patch.seededDemo !== undefined) cleanPatch.seededDemo = Boolean(patch.seededDemo);
    await updateDoc(doc(db, 'users', userId), cleanPatch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function seedStarterWorkspaceOnce(
  userId: string,
  email: string,
  displayName: string,
  defaults?: {
    taxPct?: number;
    mgrPct?: number;
    defaultCurrency?: CurrencyCode;
    platforms?: Record<string, boolean>;
    payoutConnected?: boolean;
    payoutRailLabel?: string;
    onboardingCompleted?: boolean;
  },
): Promise<void> {
  const existing = await loadUserProfile(userId);
  if (existing?.seededDemo) return;

  const batch = writeBatch(db);
  const profileRef = doc(db, 'users', userId);
  if (!existing) {
    batch.set(profileRef, {
      ownerId: userId,
      email: email.slice(0, 160),
      displayName: (displayName.trim() || 'Creator Studio').slice(0, 80),
      defaultCurrency: defaults?.defaultCurrency ?? 'USD',
      taxPct: defaults?.taxPct ?? 25,
      mgrPct: defaults?.mgrPct ?? 15,
      transferOffsetUSD: 0,
      onboardingCompleted: defaults?.onboardingCompleted ?? false,
      payoutConnected: defaults?.payoutConnected ?? false,
      payoutRailLabel: (defaults?.payoutRailLabel || 'Bank Account •••• 2644').slice(0, 80),
      seededDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(profileRef, {
      seededDemo: true,
      updatedAt: serverTimestamp(),
    });
  }

  for (const deal of INITIAL_DEALS) {
    const dealRef = doc(db, 'users', userId, 'deals', safeDocId(deal.id));
    batch.set(dealRef, {
      ownerId: userId,
      invoiceNo: deal.invoiceNo,
      brand: deal.brand,
      campaign: deal.campaign,
      amountUSD: deal.amountUSD,
      stage: deal.stage,
      terms: deal.terms,
      payoutDate: deal.payoutDate,
      channel: deal.channel,
      views: deal.views,
      deliverables: deal.deliverables,
      milestones: deal.milestones,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const plat of INITIAL_PLATFORMS) {
    const connected =
      defaults?.platforms?.[plat.name.toLowerCase()] ?? plat.connected;
    const platRef = doc(db, 'users', userId, 'platforms', safeDocId(plat.name));
    batch.set(platRef, {
      ownerId: userId,
      name: plat.name,
      followers: plat.followers,
      delta: plat.delta,
      engagement: plat.engagement,
      views: plat.views,
      connected,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${userId}`);
  }
}

export async function loadCloudWorkspace(userId: string): Promise<LoadedCloudWorkspace> {
  const profile = await loadUserProfile(userId);
  try {
    const [dealsSnap, ledgerSnap, expensesSnap, retainersSnap, platformsSnap] =
      await Promise.all([
        getDocs(
          query(
            collection(db, 'users', userId, 'deals'),
            where('ownerId', '==', userId),
            limit(100),
          ),
        ),
        getDocs(
          query(
            collection(db, 'users', userId, 'ledger'),
            where('ownerId', '==', userId),
            limit(100),
          ),
        ),
        getDocs(
          query(
            collection(db, 'users', userId, 'expenses'),
            where('ownerId', '==', userId),
            limit(100),
          ),
        ),
        getDocs(
          query(
            collection(db, 'users', userId, 'retainers'),
            where('ownerId', '==', userId),
            limit(50),
          ),
        ),
        getDocs(
          query(
            collection(db, 'users', userId, 'platforms'),
            where('ownerId', '==', userId),
            limit(10),
          ),
        ),
      ]);

    const deals: BrandDeal[] = dealsSnap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        invoiceNo: String(d.invoiceNo || ''),
        brand: String(d.brand || ''),
        campaign: String(d.campaign || ''),
        amountUSD: Number(d.amountUSD || 0),
        stage: d.stage,
        terms: d.terms,
        payoutDate: String(d.payoutDate || '2026-07-01'),
        channel: d.channel,
        views: String(d.views || '0K'),
        deliverables: Array.isArray(d.deliverables) ? d.deliverables : [],
        milestones: Array.isArray(d.milestones) ? d.milestones : [],
        ...(d.invoiceDetails && typeof d.invoiceDetails === 'object'
          ? { invoiceDetails: d.invoiceDetails }
          : {}),
      };
    });

    const ledger: LedgerEntry[] = ledgerSnap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        const ts = d.createdAt as Timestamp | undefined;
        return {
          id: docSnap.id,
          createdAt:
            String(d.entryDate || '') ||
            (ts?.toDate ? ts.toDate().toISOString() : new Date().toISOString()),
          kind: d.kind,
          bucket: d.bucket,
          direction: d.direction,
          amountUSD: Number(d.amountUSD || 0),
          amountMinor: Number(d.amountMinor || 0),
          description: String(d.description || ''),
          reference: d.reference ? String(d.reference) : undefined,
          dealId: d.dealId ? String(d.dealId) : undefined,
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const expenses: OperatingExpense[] = expensesSnap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          vendor: String(d.vendor || ''),
          category: d.category,
          amountUSD: Number(d.amountUSD || 0),
          expenseDate: String(d.expenseDate || '2026-07-01'),
          notes: String(d.notes || ''),
          deductible: Boolean(d.deductible),
        };
      })
      .sort((a, b) => b.expenseDate.localeCompare(a.expenseDate));

    const retainers: RecurringRetainer[] = retainersSnap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          brand: String(d.brand || ''),
          title: String(d.title || ''),
          amountUSD: Number(d.amountUSD || 0),
          cadence: d.cadence,
          channel: d.channel,
          nextBillingDate: String(d.nextBillingDate || '2026-07-01'),
          status: d.status,
        };
      })
      .sort((a, b) => a.nextBillingDate.localeCompare(b.nextBillingDate));

    const platforms: PlatformMetric[] = platformsSnap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        name: d.name,
        followers: String(d.followers || '0'),
        delta: String(d.delta || '+0'),
        engagement: String(d.engagement || '0%'),
        views: String(d.views || '0'),
        connected: Boolean(d.connected),
      };
    });

    return { profile, deals, ledger, expenses, retainers, platforms };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${userId}`);
  }
}

export async function saveDealToCloud(
  userId: string,
  deal: BrandDeal,
  isNew: boolean,
): Promise<void> {
  const id = safeDocId(deal.id);
  const path = `users/${userId}/deals/${id}`;
  try {
    const ref = doc(db, 'users', userId, 'deals', id);
    const payload = {
      invoiceNo: deal.invoiceNo.slice(0, 40),
      brand: deal.brand.slice(0, 80),
      campaign: deal.campaign.slice(0, 120),
      amountUSD: Number(deal.amountUSD),
      stage: deal.stage,
      terms: deal.terms,
      payoutDate: deal.payoutDate.slice(0, 10),
      channel: deal.channel,
      views: deal.views.slice(0, 32),
      deliverables: deal.deliverables.slice(0, 30),
      milestones: deal.milestones.slice(0, 15),
      ...(deal.invoiceDetails
        ? {
            invoiceDetails: {
              ...deal.invoiceDetails,
              senderName: deal.invoiceDetails.senderName.slice(0, 100),
              senderEmail: deal.invoiceDetails.senderEmail.slice(0, 160),
              senderAddress: deal.invoiceDetails.senderAddress.slice(0, 220),
              senderTaxId: deal.invoiceDetails.senderTaxId.slice(0, 60),
              clientCompany: deal.invoiceDetails.clientCompany.slice(0, 100),
              clientContact: deal.invoiceDetails.clientContact.slice(0, 100),
              clientEmail: deal.invoiceDetails.clientEmail.slice(0, 160),
              clientAddress: deal.invoiceDetails.clientAddress.slice(0, 220),
              poNumber: deal.invoiceDetails.poNumber.slice(0, 60),
              issueDate: deal.invoiceDetails.issueDate.slice(0, 10),
              taxRatePct: Math.min(30, Math.max(0, Number(deal.invoiceDetails.taxRatePct) || 0)),
              discountUSD: Math.max(0, Number(deal.invoiceDetails.discountUSD) || 0),
              paymentInstructions: deal.invoiceDetails.paymentInstructions.slice(0, 300),
              notes: deal.invoiceDetails.notes.slice(0, 400),
              lineItems: deal.invoiceDetails.lineItems.slice(0, 40).map((li) => ({
                id: li.id.slice(0, 60),
                description: li.description.slice(0, 180),
                qty: Math.max(0.01, Number(li.qty) || 1),
                unitPriceUSD: Math.max(0, Number(li.unitPriceUSD) || 0),
                ...(li.sourceExpenseId ? { sourceExpenseId: li.sourceExpenseId.slice(0, 60) } : {}),
              })),
              syncAmountToDeal: Boolean(deal.invoiceDetails.syncAmountToDeal),
            },
          }
        : {}),
      updatedAt: serverTimestamp(),
    };
    if (isNew) {
      await setDoc(ref, {
        ...payload,
        ownerId: userId,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteDealFromCloud(userId: string, dealId: string): Promise<void> {
  const id = safeDocId(dealId);
  const path = `users/${userId}/deals/${id}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'deals', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function writeLedgerEntriesToCloud(
  userId: string,
  entries: LedgerEntry[],
): Promise<void> {
  if (!entries.length) return;
  const path = `users/${userId}/ledger`;
  try {
    const batch = writeBatch(db);
    for (const e of entries) {
      const id = safeDocId(e.id);
      const data: Record<string, unknown> = {
        ownerId: userId,
        kind: e.kind,
        bucket: e.bucket,
        direction: e.direction,
        amountUSD: Number(e.amountUSD),
        amountMinor: Number(e.amountMinor),
        description: e.description.slice(0, 180),
        entryDate: e.createdAt.slice(0, 40),
        createdAt: serverTimestamp(),
      };
      if (e.reference) data.reference = e.reference.slice(0, 60);
      if (e.dealId) data.dealId = e.dealId.slice(0, 128);
      batch.set(doc(db, 'users', userId, 'ledger', id), data);
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveExpenseToCloud(
  userId: string,
  expense: OperatingExpense,
  isNew: boolean,
): Promise<void> {
  const id = safeDocId(expense.id);
  const path = `users/${userId}/expenses/${id}`;
  try {
    const ref = doc(db, 'users', userId, 'expenses', id);
    const payload = {
      vendor: expense.vendor.slice(0, 80),
      category: expense.category,
      amountUSD: Number(expense.amountUSD),
      expenseDate: expense.expenseDate.slice(0, 10),
      notes: expense.notes.slice(0, 200),
      deductible: Boolean(expense.deductible),
      updatedAt: serverTimestamp(),
    };
    if (isNew) {
      await setDoc(ref, {
        ...payload,
        ownerId: userId,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteExpenseFromCloud(
  userId: string,
  expenseId: string,
): Promise<void> {
  const id = safeDocId(expenseId);
  const path = `users/${userId}/expenses/${id}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'expenses', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveRetainerToCloud(
  userId: string,
  retainer: RecurringRetainer,
  isNew: boolean,
): Promise<void> {
  const id = safeDocId(retainer.id);
  const path = `users/${userId}/retainers/${id}`;
  try {
    const ref = doc(db, 'users', userId, 'retainers', id);
    const payload = {
      brand: retainer.brand.slice(0, 80),
      title: retainer.title.slice(0, 120),
      amountUSD: Number(retainer.amountUSD),
      cadence: retainer.cadence,
      channel: retainer.channel,
      nextBillingDate: retainer.nextBillingDate.slice(0, 10),
      status: retainer.status,
      updatedAt: serverTimestamp(),
    };
    if (isNew) {
      await setDoc(ref, {
        ...payload,
        ownerId: userId,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteRetainerFromCloud(
  userId: string,
  retainerId: string,
): Promise<void> {
  const id = safeDocId(retainerId);
  const path = `users/${userId}/retainers/${id}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'retainers', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function savePlatformToCloud(
  userId: string,
  platform: PlatformMetric,
): Promise<void> {
  const id = safeDocId(platform.name);
  const path = `users/${userId}/platforms/${id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'platforms', id), {
      ownerId: userId,
      name: platform.name,
      followers: platform.followers.slice(0, 40),
      delta: platform.delta.slice(0, 20),
      engagement: platform.engagement.slice(0, 20),
      views: platform.views.slice(0, 20),
      connected: Boolean(platform.connected),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
