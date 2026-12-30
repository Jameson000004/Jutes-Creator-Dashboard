import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  Briefcase,
  CalendarDays,
  Download,
  Eye,
  EyeOff,
  Home,
  LayoutGrid,
  LogOut,
  Moon,
  Plus,
  Receipt,
  Repeat,
  Search,
  Settings,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { ViewMode } from '../types/jutes';
import { ThemeMode } from '../context/ThemeContext';

interface CommandItem {
  id: string;
  group: 'Quick Actions' | 'Appearance' | 'Navigate';
  label: string;
  hint: string;
  icon: React.ReactNode;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  privacyMasked: boolean;
  theme: ThemeMode;
  reducedMotion: boolean;
  onClose: () => void;
  onNavigate: (view: ViewMode) => void;
  onNewDeal: () => void;
  onLogExpense: () => void;
  onAddRetainer: () => void;
  onOpenTransfer: () => void;
  onTogglePrivacy: () => void;
  onToggleTheme: () => void;
  onToggleMotion: () => void;
  onExportJson: () => void;
  onSignOut: () => void;
}

export function CommandPalette({
  open,
  privacyMasked,
  theme,
  reducedMotion,
  onClose,
  onNavigate,
  onNewDeal,
  onLogExpense,
  onAddRetainer,
  onOpenTransfer,
  onTogglePrivacy,
  onToggleTheme,
  onToggleMotion,
  onExportJson,
  onSignOut,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const items: CommandItem[] = useMemo(
    () => [
      {
        id: 'act-deal',
        group: 'Quick Actions',
        label: 'New Brand Deal',
        hint: 'Add sponsorship to pipeline',
        icon: <Plus className="w-4 h-4 text-pink-600 dark:text-[#FF7EB3]" />,
        run: onNewDeal,
      },
      {
        id: 'act-expense',
        group: 'Quick Actions',
        label: 'Log Operating Expense',
        hint: 'Gear, software, or contractor cost',
        icon: <Receipt className="w-4 h-4 text-rose-600 dark:text-[#FF4D94]" />,
        run: onLogExpense,
      },
      {
        id: 'act-retainer',
        group: 'Quick Actions',
        label: 'Add Recurring Retainer',
        hint: 'Monthly or quarterly sponsor deal',
        icon: <Repeat className="w-4 h-4 text-purple-700 dark:text-purple-300" />,
        run: onAddRetainer,
      },
      {
        id: 'act-transfer',
        group: 'Quick Actions',
        label: 'Instant Transfer',
        hint: 'Move funds from Bank •••• 2644',
        icon: <ArrowLeftRight className="w-4 h-4 text-blue-700 dark:text-[#80BAFF]" />,
        run: onOpenTransfer,
      },
      {
        id: 'act-theme',
        group: 'Appearance',
        label: theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        hint: theme === 'dark' ? 'Alabaster daylight glass' : 'Obsidian reeded glass',
        icon:
          theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-500 dark:text-amber-300" />
          ) : (
            <Moon className="w-4 h-4 text-indigo-700 dark:text-indigo-300" />
          ),
        run: onToggleTheme,
      },
      {
        id: 'act-motion',
        group: 'Appearance',
        label: reducedMotion ? 'Enable Full Motion' : 'Enable Reduced Motion',
        hint: reducedMotion ? 'Restore 3D tilt & sheen' : 'Calm transitions & disable tilt',
        icon: <Sparkles className="w-4 h-4 text-purple-700 dark:text-purple-300" />,
        run: onToggleMotion,
      },
      {
        id: 'act-privacy',
        group: 'Quick Actions',
        label: privacyMasked ? 'Show Monetary Figures' : 'Mask Monetary Figures',
        hint: 'Toggle privacy redaction',
        icon: privacyMasked ? (
          <Eye className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
        ) : (
          <EyeOff className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
        ),
        run: onTogglePrivacy,
      },
      {
        id: 'act-export',
        group: 'Quick Actions',
        label: 'Export JSON Backup',
        hint: 'Download local snapshot',
        icon: <Download className="w-4 h-4 text-slate-700 dark:text-zinc-200" />,
        run: onExportJson,
      },
      {
        id: 'nav-app',
        group: 'Navigate',
        label: 'Workspace',
        hint: 'Dual-pane balance & payments',
        icon: <LayoutGrid className="w-4 h-4 text-slate-700 dark:text-zinc-200" />,
        run: () => onNavigate('app'),
      },
      {
        id: 'nav-studio',
        group: 'Navigate',
        label: 'Deal Studio',
        hint: 'Contracts, milestones & invoices',
        icon: <Briefcase className="w-4 h-4 text-slate-700 dark:text-zinc-200" />,
        run: () => onNavigate('studio'),
      },
      {
        id: 'nav-cashflow',
        group: 'Navigate',
        label: 'Cashflow Calendar',
        hint: 'Expenses, retainers & monthly view',
        icon: <CalendarDays className="w-4 h-4 text-slate-700 dark:text-zinc-200" />,
        run: () => onNavigate('cashflow'),
      },
      {
        id: 'nav-ledger',
        group: 'Navigate',
        label: 'Transaction Ledger',
        hint: 'Double-entry journal & CSV',
        icon: <BookOpen className="w-4 h-4 text-slate-700 dark:text-zinc-200" />,
        run: () => onNavigate('ledger'),
      },
      {
        id: 'nav-attr',
        group: 'Navigate',
        label: 'Platform Attribution',
        hint: 'YouTube, TikTok & Instagram ROI',
        icon: <BarChart3 className="w-4 h-4 text-slate-700 dark:text-zinc-200" />,
        run: () => onNavigate('attribution'),
      },
      {
        id: 'nav-settings',
        group: 'Navigate',
        label: 'Settings',
        hint: 'Profile, appearance & split rules',
        icon: <Settings className="w-4 h-4 text-slate-700 dark:text-zinc-200" />,
        run: () => onNavigate('settings'),
      },
      {
        id: 'nav-landing',
        group: 'Navigate',
        label: 'Landing Page',
        hint: 'Public overview & simulator',
        icon: <Home className="w-4 h-4 text-slate-700 dark:text-zinc-200" />,
        run: () => onNavigate('landing'),
      },
      {
        id: 'act-signout',
        group: 'Quick Actions',
        label: 'Sign Out',
        hint: 'Return to sign-in screen',
        icon: <LogOut className="w-4 h-4 text-rose-600 dark:text-rose-300" />,
        run: onSignOut,
      },
    ],
    [
      privacyMasked,
      theme,
      reducedMotion,
      onNewDeal,
      onLogExpense,
      onAddRetainer,
      onOpenTransfer,
      onToggleTheme,
      onToggleMotion,
      onTogglePrivacy,
      onExportJson,
      onNavigate,
      onSignOut,
    ],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.hint.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q),
    );
  }, [items, query]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    window.setTimeout(() => inputRef.current?.focus(), 20);
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const executeItem = (item: CommandItem) => {
    onClose();
    item.run();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0,
      );
    } else if (e.key === 'Enter' && filtered[activeIndex]) {
      e.preventDefault();
      executeItem(filtered[activeIndex]);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick command menu"
      onClick={onClose}
      onKeyDown={handleKeyDown}
      className="fixed inset-0 z-50 bg-slate-950/35 dark:bg-black/65 backdrop-blur-sm flex items-start justify-center pt-[12vh] px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[540px] jutes-auth-glass jutes-chromatic-frame rounded-[24px] overflow-hidden shadow-2xl jutes-view-enter"
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-900/10 dark:border-white/12">
          <Search className="w-4 h-4 text-slate-500 dark:text-zinc-300 shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a view, toggle theme, or quick-add…"
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white placeholder-slate-500 dark:placeholder-zinc-400 outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command menu"
            className="w-8 h-8 rounded-full bg-slate-900/[0.06] hover:bg-slate-900/[0.12] dark:bg-white/[0.08] dark:hover:bg-white/[0.16] flex items-center justify-center text-slate-600 hover:text-slate-900 dark:text-zinc-200 dark:hover:text-white cursor-pointer transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="max-h-[380px] overflow-y-auto jutes-scroll jutes-scroll-fade p-2 pb-8 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-600 dark:text-zinc-300">
              No matching commands for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => executeItem(item)}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-[14px] text-left transition-colors min-h-[44px] cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-[#FF1E7A]/14 via-[#9333EA]/12 to-[#1D4ED8]/16 dark:from-[#FF1E7A]/20 dark:via-[#9333EA]/18 dark:to-[#1D4ED8]/24 border border-[#9333EA]/35 dark:border-[#A855F7]/45'
                      : 'border border-transparent hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-[10px] bg-slate-900/[0.06] dark:bg-white/[0.07] flex items-center justify-center shrink-0">
                      {item.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {item.label}
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-zinc-300 truncate">
                        {item.hint}
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono-ledger text-slate-500 dark:text-zinc-400 shrink-0 hidden sm:inline">
                    {item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-slate-900/10 dark:border-white/10 flex items-center justify-between text-[11px] font-mono-ledger text-slate-600 dark:text-zinc-300">
          <span>↑↓ Navigate · Enter Select</span>
          <span>Esc Close</span>
        </div>
      </div>
    </div>
  );
}
