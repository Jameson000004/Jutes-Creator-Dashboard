import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  FileSpreadsheet,
  PencilLine,
  Plus,
  Printer,
  Receipt,
  Save,
  Trash2,
} from 'lucide-react';
import {
  BrandDeal,
  CurrencyCode,
  InvoiceDetails,
  InvoiceLineItem,
  OperatingExpense,
} from '../types/jutes';
import {
  buildAllInvoicesCSV,
  buildInvoiceCSV,
  buildInvoiceSummaryText,
  computeInvoiceTotals,
  createDefaultInvoiceDetails,
  validateInvoiceDetails,
} from '../utils/invoice';
import { formatMoney } from '../utils/ledger';

interface InvoiceBuilderPanelProps {
  deal: BrandDeal;
  allDeals: BrandDeal[];
  expenses: OperatingExpense[];
  currency: CurrencyCode;
  privacyMasked: boolean;
  taxReservePct: number;
  mgrSplitPct: number;
  senderName: string;
  senderEmail: string;
  payoutRailLabel: string;
  isSettled: boolean;
  onSaveInvoice: (
    dealId: string,
    details: InvoiceDetails,
    syncedAmountUSD?: number,
    updatedDueDate?: string,
  ) => void;
  onSettleDeal: (dealId: string) => void;
  onNotify: (message: string) => void;
}

function downloadTextFile(filename: string, content: string, mime = 'text/csv;charset=utf-8;') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function InvoiceBuilderPanel({
  deal,
  allDeals,
  expenses,
  currency,
  privacyMasked,
  taxReservePct,
  mgrSplitPct,
  senderName,
  senderEmail,
  payoutRailLabel,
  isSettled,
  onSaveInvoice,
  onSettleDeal,
  onNotify,
}: InvoiceBuilderPanelProps) {
  const [mode, setMode] = useState<'preview' | 'edit'>('preview');
  const [draft, setDraft] = useState<InvoiceDetails>(() =>
    createDefaultInvoiceDetails(deal, senderName, senderEmail, payoutRailLabel),
  );
  const [draftDueDate, setDraftDueDate] = useState(deal.payoutDate);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Sync draft when switching to another deal or updating deal deliverables/amount externally
  useEffect(() => {
    setDraft(createDefaultInvoiceDetails(deal, senderName, senderEmail, payoutRailLabel));
    setDraftDueDate(deal.payoutDate);
    setError(null);
  }, [deal.id, deal.invoiceDetails, deal.payoutDate, senderName, senderEmail, payoutRailLabel]);

  const totals = useMemo(
    () => computeInvoiceTotals(draft, taxReservePct, mgrSplitPct),
    [draft, taxReservePct, mgrSplitPct],
  );

  const attachedExpenseIds = useMemo(
    () => new Set(draft.lineItems.map((item) => item.sourceExpenseId).filter(Boolean)),
    [draft.lineItems],
  );

  const availableExpenses = useMemo(
    () => expenses.filter((exp) => !attachedExpenseIds.has(exp.id)),
    [expenses, attachedExpenseIds],
  );

  const updateField = <K extends keyof InvoiceDetails>(key: K, value: InvoiceDetails[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setError(null);
  };

  const updateLineItem = (
    id: string,
    patch: Partial<Pick<InvoiceLineItem, 'description' | 'qty' | 'unitPriceUSD'>>,
  ) => {
    setDraft((prev) => ({
      ...prev,
      lineItems: prev.lineItems.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
    setError(null);
  };

  const addBlankLineItem = () => {
    const newItem: InvoiceLineItem = {
      id: `li-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      description: '',
      qty: 1,
      unitPriceUSD: 0,
    };
    setDraft((prev) => ({ ...prev, lineItems: [...prev.lineItems, newItem] }));
  };

  const removeLineItem = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      lineItems: prev.lineItems.filter((item) => item.id !== id),
    }));
  };

  const pullExpenseAsLineItem = (expense: OperatingExpense) => {
    const newItem: InvoiceLineItem = {
      id: `li-exp-${expense.id}`,
      description: `Reimbursable: ${expense.vendor} (${expense.category})`,
      qty: 1,
      unitPriceUSD: expense.amountUSD,
      sourceExpenseId: expense.id,
    };
    setDraft((prev) => ({ ...prev, lineItems: [...prev.lineItems, newItem] }));
    setError(null);
    onNotify(`Added ${expense.vendor} as a billable line item.`);
  };

  const handleSave = () => {
    const validationErr = validateInvoiceDetails(draft);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(draftDueDate)) {
      setError('Due date must use YYYY-MM-DD format.');
      return;
    }
    if (draft.syncAmountToDeal && totals.grandTotalUSD <= 0) {
      setError('Invoice total must be greater than $0 to sync back to the deal.');
      return;
    }
    onSaveInvoice(
      deal.id,
      draft,
      draft.syncAmountToDeal ? totals.grandTotalUSD : undefined,
      draftDueDate !== deal.payoutDate ? draftDueDate : undefined,
    );
    setMode('preview');
  };

  const handleDownloadInvoiceCsv = () => {
    const csv = buildInvoiceCSV({ ...deal, payoutDate: draftDueDate }, draft, totals, currency);
    downloadTextFile(`${deal.invoiceNo.toLowerCase()}-invoice.csv`, csv);
    onNotify(`Downloaded CSV for ${deal.invoiceNo}.`);
  };

  const handleDownloadAllCsv = () => {
    const csv = buildAllInvoicesCSV(
      allDeals,
      currency,
      taxReservePct,
      mgrSplitPct,
      senderName,
      senderEmail,
      payoutRailLabel,
    );
    downloadTextFile(`jutes-invoices-report-${currency.toLowerCase()}.csv`, csv);
    onNotify(`Exported all ${allDeals.length} invoices to CSV.`);
  };

  const handleCopySummary = async () => {
    const text = buildInvoiceSummaryText({ ...deal, payoutDate: draftDueDate }, draft, totals, currency);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onNotify(`Copied ${deal.invoiceNo} summary to clipboard.`);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('Clipboard unavailable in this browser context.');
    }
  };

  const handlePrint = () => {
    if (mode !== 'preview') {
      setMode('preview');
      window.setTimeout(() => window.print(), 120);
      return;
    }
    window.print();
  };

  const inputClass =
    'w-full px-3 py-2 rounded-[12px] bg-white/85 border border-slate-900/12 text-xs text-[#121318] placeholder:text-slate-400 focus:outline-none focus:border-blue-600/60 dark:bg-[#070709] dark:border-white/14 dark:text-white dark:placeholder:text-zinc-500 dark:focus:border-sky-400/60 min-h-[38px]';
  const labelClass = 'block text-[11px] font-medium text-slate-600 dark:text-zinc-300 mb-1';

  return (
    <div className="print-invoice jutes-glass rounded-[24px] p-5 sm:p-6 space-y-5">
      {/* Header & Mode / Export Toolbar */}
      <div className="space-y-3 border-b border-slate-900/12 dark:border-white/12 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-slate-900/[0.06] border border-slate-900/12 text-[#121318] dark:bg-white/[0.08] dark:border-white/12 flex items-center justify-center dark:text-white shrink-0">
              <Receipt className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-mono-ledger text-slate-600 dark:text-zinc-300 truncate">
                Branded Creator Invoice · {draft.syncAmountToDeal ? 'Live-synced' : 'Manual total'}
              </p>
              <h3 className="font-display text-lg font-bold text-[#121318] dark:text-white truncate">
                {deal.invoiceNo} · {draft.clientCompany || deal.brand}
              </h3>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Invoice view mode"
            className="print-hide inline-flex p-1 rounded-full bg-slate-900/[0.06] border border-slate-900/10 dark:bg-[#070709]/80 dark:border-white/12 shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'preview'}
              onClick={() => setMode('preview')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold min-h-[34px] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                mode === 'preview'
                  ? 'bg-[#121318] text-[#F8FAFC] dark:bg-white dark:text-[#070709]'
                  : 'text-slate-700 hover:text-[#121318] dark:text-zinc-200 dark:hover:text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Preview</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'edit'}
              onClick={() => setMode('edit')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold min-h-[34px] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                mode === 'edit'
                  ? 'bg-[#121318] text-[#F8FAFC] dark:bg-white dark:text-[#070709]'
                  : 'text-slate-700 hover:text-[#121318] dark:text-zinc-200 dark:hover:text-white'
              }`}
            >
              <PencilLine className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Edit Builder</span>
            </button>
          </div>
        </div>

        <div className="print-hide flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-[11px] font-mono-ledger text-slate-600 dark:text-zinc-300">
            Due {draftDueDate} · {deal.terms}
          </span>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopySummary}
              className="px-3 py-1.5 rounded-full bg-slate-900/[0.06] hover:bg-slate-900/[0.12] border border-slate-900/10 text-[#121318] dark:bg-white/[0.08] dark:hover:bg-white/15 dark:border-white/10 text-xs font-semibold dark:text-white min-h-[34px] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadInvoiceCsv}
              aria-label="Download invoice CSV"
              className="px-3 py-1.5 rounded-full bg-slate-900/[0.06] hover:bg-slate-900/[0.12] border border-slate-900/10 text-[#121318] dark:bg-white/[0.08] dark:hover:bg-white/15 dark:border-white/10 text-xs font-semibold dark:text-white min-h-[34px] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>CSV</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadAllCsv}
              aria-label="Export all invoices CSV"
              title="Download CSV report of all pipeline invoices"
              className="px-3 py-1.5 rounded-full bg-slate-900/[0.06] hover:bg-slate-900/[0.12] border border-slate-900/10 text-[#121318] dark:bg-white/[0.08] dark:hover:bg-white/15 dark:border-white/10 text-xs font-semibold dark:text-white min-h-[34px] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
              <span>All CSV</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              aria-label="Print branded invoice"
              className="px-3.5 py-1.5 rounded-full bg-slate-900/[0.09] hover:bg-slate-900/[0.16] text-[#121318] dark:bg-white/12 dark:hover:bg-white/22 text-xs font-semibold dark:text-white min-h-[34px] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Print / PDF</span>
            </button>
          </div>
        </div>
      </div>

      {mode === 'edit' ? (
        <div className="print-hide space-y-5">
          {/* From / Bill To */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-[18px] bg-slate-900/[0.03] border border-slate-900/10 dark:bg-[#070709]/65 dark:border-white/10 space-y-3">
              <p className="text-xs font-mono-ledger uppercase tracking-wider text-pink-700 dark:text-[#FF6AA8]">
                From (Creator Studio)
              </p>
              <div>
                <label htmlFor="inv-sender-name" className={labelClass}>Studio / Legal Name</label>
                <input
                  id="inv-sender-name"
                  type="text"
                  value={draft.senderName}
                  onChange={(e) => updateField('senderName', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="inv-sender-email" className={labelClass}>Billing Email</label>
                  <input
                    id="inv-sender-email"
                    type="email"
                    value={draft.senderEmail}
                    onChange={(e) => updateField('senderEmail', e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="inv-sender-tax" className={labelClass}>Tax ID / EIN (optional)</label>
                  <input
                    id="inv-sender-tax"
                    type="text"
                    placeholder="XX-XXXXXXX"
                    value={draft.senderTaxId}
                    onChange={(e) => updateField('senderTaxId', e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="inv-sender-addr" className={labelClass}>Studio Address</label>
                <input
                  id="inv-sender-addr"
                  type="text"
                  placeholder="City, Country"
                  value={draft.senderAddress}
                  onChange={(e) => updateField('senderAddress', e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="p-4 rounded-[18px] bg-slate-900/[0.03] border border-slate-900/10 dark:bg-[#070709]/65 dark:border-white/10 space-y-3">
              <p className="text-xs font-mono-ledger uppercase tracking-wider text-blue-700 dark:text-[#60A5FA]">
                Bill To (Brand Client)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="inv-client-company" className={labelClass}>Company Name</label>
                  <input
                    id="inv-client-company"
                    type="text"
                    value={draft.clientCompany}
                    onChange={(e) => updateField('clientCompany', e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="inv-client-contact" className={labelClass}>Contact Person</label>
                  <input
                    id="inv-client-contact"
                    type="text"
                    value={draft.clientContact}
                    onChange={(e) => updateField('clientContact', e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="inv-client-email" className={labelClass}>Accounts Payable Email</label>
                  <input
                    id="inv-client-email"
                    type="email"
                    value={draft.clientEmail}
                    onChange={(e) => updateField('clientEmail', e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="inv-po" className={labelClass}>PO Number (optional)</label>
                  <input
                    id="inv-po"
                    type="text"
                    placeholder="PO-2026-001"
                    value={draft.poNumber}
                    onChange={(e) => updateField('poNumber', e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="inv-client-addr" className={labelClass}>Billing Address</label>
                <input
                  id="inv-client-addr"
                  type="text"
                  placeholder="Street, City, Postal Code"
                  value={draft.clientAddress}
                  onChange={(e) => updateField('clientAddress', e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          {/* Dates & Line Items */}
          <div className="p-4 rounded-[18px] bg-slate-900/[0.03] border border-slate-900/10 dark:bg-[#070709]/65 dark:border-white/10 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor="inv-issue-date" className={labelClass}>Issue Date</label>
                <input
                  id="inv-issue-date"
                  type="date"
                  value={draft.issueDate}
                  onChange={(e) => updateField('issueDate', e.target.value)}
                  className={`${inputClass} [color-scheme:light] dark:[color-scheme:dark]`}
                />
              </div>
              <div>
                <label htmlFor="inv-due-date" className={labelClass}>Due Date</label>
                <input
                  id="inv-due-date"
                  type="date"
                  value={draftDueDate}
                  onChange={(e) => setDraftDueDate(e.target.value)}
                  className={`${inputClass} [color-scheme:light] dark:[color-scheme:dark]`}
                />
              </div>
              <div>
                <label htmlFor="inv-tax-rate" className={labelClass}>Invoice Tax / VAT (%)</label>
                <input
                  id="inv-tax-rate"
                  type="number"
                  min={0}
                  max={30}
                  step="0.5"
                  value={draft.taxRatePct}
                  onChange={(e) => updateField('taxRatePct', Number(e.target.value))}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="inv-discount" className={labelClass}>Discount (USD)</label>
                <input
                  id="inv-discount"
                  type="number"
                  min={0}
                  step="10"
                  value={draft.discountUSD}
                  onChange={(e) => updateField('discountUSD', Number(e.target.value))}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#121318] dark:text-white">
                  Itemized Line Items
                </span>
                <button
                  type="button"
                  onClick={addBlankLineItem}
                  className="px-3 py-1.5 rounded-full bg-slate-900/[0.08] hover:bg-slate-900/[0.14] text-[#121318] dark:bg-white/10 dark:hover:bg-white/20 dark:text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add Item</span>
                </button>
              </div>

              <div className="space-y-2">
                {draft.lineItems.map((item) => (
                  <div
                    key={item.id}
                    className="grid grid-cols-12 gap-2 items-center p-2 rounded-[14px] bg-white/75 border border-slate-900/10 dark:bg-white/[0.04] dark:border-white/10"
                  >
                    <input
                      type="text"
                      aria-label="Line item description"
                      placeholder="Deliverable or fee description"
                      value={item.description}
                      onChange={(e) => updateLineItem(item.id, { description: e.target.value })}
                      className={`${inputClass} col-span-12 sm:col-span-6`}
                    />
                    <input
                      type="number"
                      aria-label="Line item quantity"
                      min={0.25}
                      step="1"
                      value={item.qty}
                      onChange={(e) => updateLineItem(item.id, { qty: Number(e.target.value) })}
                      className={`${inputClass} col-span-4 sm:col-span-2 text-right font-mono-ledger`}
                    />
                    <input
                      type="number"
                      aria-label="Line item unit price USD"
                      min={0}
                      step="50"
                      value={item.unitPriceUSD}
                      onChange={(e) =>
                        updateLineItem(item.id, { unitPriceUSD: Number(e.target.value) })
                      }
                      className={`${inputClass} col-span-6 sm:col-span-3 text-right font-mono-ledger`}
                    />
                    <button
                      type="button"
                      onClick={() => removeLineItem(item.id)}
                      aria-label="Remove line item"
                      className="col-span-2 sm:col-span-1 h-[38px] rounded-[10px] hover:bg-rose-500/15 text-slate-500 hover:text-rose-700 dark:text-zinc-400 dark:hover:text-rose-300 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Pull in Reimbursable Expenses from Cashflow */}
            {availableExpenses.length > 0 && (
              <div className="pt-2 border-t border-slate-900/[0.08] dark:border-white/[0.08] space-y-2">
                <p className="text-[11px] font-mono-ledger text-slate-600 dark:text-zinc-300">
                  Pull Reimbursable Expenses from Cashflow
                </p>
                <div className="flex flex-wrap gap-2">
                  {availableExpenses.slice(0, 6).map((exp) => (
                    <button
                      key={exp.id}
                      type="button"
                      onClick={() => pullExpenseAsLineItem(exp)}
                      className="px-3 py-1.5 rounded-full bg-emerald-500/10 hover:bg-emerald-500/18 border border-emerald-600/20 text-emerald-800 dark:text-emerald-200 text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" aria-hidden="true" />
                      <span>
                        {exp.vendor} · {formatMoney(exp.amountUSD, currency, privacyMasked, 0)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Payment Instructions, Notes & Live Sync Toggle */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="inv-pay-info" className={labelClass}>Payment Instructions</label>
              <textarea
                id="inv-pay-info"
                rows={2}
                value={draft.paymentInstructions}
                onChange={(e) => updateField('paymentInstructions', e.target.value)}
                className={`${inputClass} py-2.5 resize-none`}
              />
            </div>
            <div>
              <label htmlFor="inv-notes" className={labelClass}>Client Notes &amp; Terms</label>
              <textarea
                id="inv-notes"
                rows={2}
                value={draft.notes}
                onChange={(e) => updateField('notes', e.target.value)}
                className={`${inputClass} py-2.5 resize-none`}
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-900/10 dark:border-white/10">
            <label className="inline-flex items-center gap-2.5 text-xs text-slate-700 dark:text-zinc-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={draft.syncAmountToDeal}
                onChange={(e) => updateField('syncAmountToDeal', e.target.checked)}
                className="w-4 h-4 accent-[#1D4ED8] rounded"
              />
              <span>
                Sync invoice grand total (
                <strong className="font-mono-ledger">
                  {formatMoney(totals.grandTotalUSD, currency, privacyMasked, 2)}
                </strong>
                ) live to Deal, Workspace &amp; Ledger splits
              </span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMode('preview')}
                className="px-4 py-2.5 rounded-full bg-slate-900/[0.06] hover:bg-slate-900/[0.12] text-slate-800 dark:bg-white/[0.08] dark:hover:bg-white/15 dark:text-zinc-200 text-xs font-semibold min-h-[42px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="px-5 py-2.5 rounded-full bg-[#121318] text-[#F8FAFC] hover:bg-[#1E222D] dark:bg-white dark:text-[#070709] dark:hover:bg-zinc-200 text-xs font-semibold min-h-[42px] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Save Invoice</span>
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs text-rose-700 dark:text-rose-300 font-medium">
              {error}
            </p>
          )}
        </div>
      ) : (
        /* BRANDED PRINTABLE INVOICE PREVIEW */
        <div className="space-y-5">
          {/* Sender / Client / Meta Sheet */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-[18px] bg-white/80 border border-slate-900/10 dark:bg-[#070709]/80 dark:border-white/10">
            <div className="space-y-0.5 text-xs">
              <p className="text-[11px] font-mono-ledger uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-1">
                From
              </p>
              <p className="font-semibold text-[#121318] dark:text-white">{draft.senderName}</p>
              <p className="text-slate-600 dark:text-zinc-300">{draft.senderEmail}</p>
              {draft.senderAddress && (
                <p className="text-slate-500 dark:text-zinc-400">{draft.senderAddress}</p>
              )}
              {draft.senderTaxId && (
                <p className="font-mono-ledger text-[11px] text-slate-500 dark:text-zinc-400">
                  Tax ID: {draft.senderTaxId}
                </p>
              )}
            </div>

            <div className="space-y-0.5 text-xs">
              <p className="text-[11px] font-mono-ledger uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-1">
                Bill To
              </p>
              <p className="font-semibold text-[#121318] dark:text-white">{draft.clientCompany}</p>
              {draft.clientContact && (
                <p className="text-slate-600 dark:text-zinc-300">{draft.clientContact}</p>
              )}
              {draft.clientEmail && (
                <p className="text-slate-600 dark:text-zinc-300">{draft.clientEmail}</p>
              )}
              {draft.clientAddress && (
                <p className="text-slate-500 dark:text-zinc-400">{draft.clientAddress}</p>
              )}
            </div>

            <div className="space-y-1 text-xs sm:text-right font-mono-ledger">
              <p className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-1">
                Invoice Details
              </p>
              <p className="text-slate-700 dark:text-zinc-200">Issued: {draft.issueDate}</p>
              <p className="text-slate-900 dark:text-white font-semibold">
                Due: {draftDueDate}
              </p>
              <p className="text-slate-600 dark:text-zinc-300">Terms: {deal.terms}</p>
              {draft.poNumber && (
                <p className="text-blue-700 dark:text-sky-300">PO #: {draft.poNumber}</p>
              )}
            </div>
          </div>

          {/* Itemized Line Items Table */}
          <div className="overflow-x-auto rounded-[16px] border border-slate-900/10 dark:border-white/10">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-900/[0.04] dark:bg-white/[0.05] text-slate-600 dark:text-zinc-300 font-mono-ledger text-[11px]">
                <tr>
                  <th className="py-2.5 px-3.5 font-medium">Description</th>
                  <th className="py-2.5 px-3 text-right font-medium">Qty</th>
                  <th className="py-2.5 px-3 text-right font-medium">Rate</th>
                  <th className="py-2.5 px-3.5 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/[0.08] dark:divide-white/[0.08]">
                {draft.lineItems.map((item) => (
                  <tr key={item.id} className="bg-white/60 dark:bg-transparent">
                    <td className="py-2.5 px-3.5 text-[#121318] dark:text-zinc-100">
                      {item.description}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-ledger text-slate-600 dark:text-zinc-300">
                      {item.qty}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-ledger text-slate-600 dark:text-zinc-300">
                      {formatMoney(item.unitPriceUSD, currency, privacyMasked, 2)}
                    </td>
                    <td className="py-2.5 px-3.5 text-right font-mono-ledger font-semibold text-[#121318] dark:text-white">
                      {formatMoney(item.qty * item.unitPriceUSD, currency, privacyMasked, 2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals Summary Row */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            <div className="md:col-span-7 space-y-2 text-xs">
              <div className="p-3.5 rounded-[14px] bg-slate-900/[0.03] border border-slate-900/[0.08] dark:bg-white/[0.04] dark:border-white/[0.08]">
                <p className="text-[11px] font-mono-ledger uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-1">
                  Payment Instructions
                </p>
                <p className="text-slate-700 dark:text-zinc-200 leading-relaxed">
                  {draft.paymentInstructions}
                </p>
              </div>
              {draft.notes && (
                <p className="text-[11px] text-slate-600 dark:text-zinc-400 px-1 leading-relaxed">
                  {draft.notes}
                </p>
              )}
            </div>

            <div className="md:col-span-5 space-y-1.5 text-xs p-3.5 rounded-[14px] bg-white/75 border border-slate-900/10 dark:bg-[#070709]/80 dark:border-white/10">
              <div className="flex justify-between text-slate-600 dark:text-zinc-300">
                <span>Subtotal</span>
                <span className="font-mono-ledger">
                  {formatMoney(totals.subtotalUSD, currency, privacyMasked, 2)}
                </span>
              </div>
              {totals.discountUSD > 0 && (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-300">
                  <span>Discount</span>
                  <span className="font-mono-ledger">
                    -{formatMoney(totals.discountUSD, currency, privacyMasked, 2)}
                  </span>
                </div>
              )}
              {draft.taxRatePct > 0 && (
                <div className="flex justify-between text-slate-600 dark:text-zinc-300">
                  <span>Tax / VAT ({draft.taxRatePct}%)</span>
                  <span className="font-mono-ledger">
                    {formatMoney(totals.invoiceTaxUSD, currency, privacyMasked, 2)}
                  </span>
                </div>
              )}
              <div className="flex justify-between items-baseline pt-2 mt-1 border-t border-slate-900/12 dark:border-white/12">
                <span className="font-semibold text-[#121318] dark:text-white">Total Due</span>
                <span className="dot-numeral text-xl text-[#121318] dark:text-white">
                  {formatMoney(totals.grandTotalUSD, currency, privacyMasked, 2)}
                </span>
              </div>
            </div>
          </div>

          {/* Internal Creator Split Breakdown (hidden on client PDF print) */}
          <div className="print-hide grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-[16px] bg-white/80 dark:bg-[#070709] border border-slate-900/10 dark:border-white/12">
              <span className="text-xs text-slate-600 dark:text-zinc-300">Gross Invoice Value</span>
              <div className="dot-numeral text-xl text-[#121318] dark:text-white mt-1">
                {formatMoney(totals.grandTotalUSD, currency, privacyMasked, 2)}
              </div>
              <span className="text-[11px] font-mono-ledger text-slate-500 dark:text-zinc-400 mt-1 block">
                {draft.lineItems.length} line item{draft.lineItems.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="p-4 rounded-[16px] bg-white/80 dark:bg-[#070709] border border-slate-900/10 dark:border-white/12">
              <span className="text-xs text-slate-600 dark:text-zinc-300">
                Tax ({taxReservePct}%) + Mgr ({mgrSplitPct}%)
              </span>
              <div className="dot-numeral text-xl text-pink-700 dark:text-[#FF6AA8] mt-1">
                {privacyMasked
                  ? '••••'
                  : `-${formatMoney(totals.taxReserveUSD + totals.mgrSplitUSD, currency, false, 2)}`}
              </div>
              <span className="text-[11px] font-mono-ledger text-slate-600 dark:text-zinc-300 mt-1 block">
                Tax {formatMoney(totals.taxReserveUSD, currency, privacyMasked, 0)} · Mgr{' '}
                {formatMoney(totals.mgrSplitUSD, currency, privacyMasked, 0)}
              </span>
            </div>

            <div className="p-4 rounded-[16px] card-upcoming">
              <span className="text-xs text-white/90">Net Creator Take-Home</span>
              <div
                data-testid="invoice-net-takehome"
                className="dot-numeral text-xl text-white mt-1"
              >
                {formatMoney(totals.netTakeHomeUSD, currency, privacyMasked, 2)}
              </div>
              <span className="text-[11px] font-mono-ledger text-white/80 mt-1 block">
                {payoutRailLabel}
              </span>
            </div>
          </div>

          <div className="print-hide flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-900/[0.08] dark:border-white/[0.08]">
            <p className="text-xs text-slate-600 dark:text-zinc-300">
              {isSettled
                ? 'Credited to Total Balance and recorded in the Transaction Ledger.'
                : 'Settling transitions this deal to Settled, credits Total Balance, and logs exact split rows.'}
            </p>
            <button
              type="button"
              onClick={() => onSettleDeal(deal.id)}
              disabled={isSettled}
              className={`px-5 py-2.5 rounded-full font-semibold text-xs min-h-[44px] whitespace-nowrap shrink-0 transition-colors active:scale-[0.97] ${
                isSettled
                  ? 'bg-emerald-500/12 text-emerald-800 border border-emerald-600/25 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/25 cursor-default'
                  : 'bg-[#121318] text-[#F8FAFC] hover:bg-[#1E222D] dark:bg-white dark:text-[#070709] dark:hover:bg-zinc-200 cursor-pointer'
              }`}
            >
              {isSettled ? 'Settled in Total Balance' : 'Settle Payout Now'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
