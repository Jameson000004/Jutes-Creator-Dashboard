import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { ChannelName, JutesState, WEEKLY_SERIES } from '../types/jutes';
import { channelMultiplier, effectiveCpmUSD, formatMoney } from '../utils/ledger';
import { HoverGlowCard } from './HoverGlowCard';
import { PlatformGlyph } from './BrandIcons';

interface AttributionViewProps {
  state: JutesState;
  activeChannel: 'All' | ChannelName;
  onSetChannel: (channel: 'All' | ChannelName) => void;
  onOpenDealInStudio: (dealId: string) => void;
}

const CHANNEL_OPTIONS: Array<'All' | ChannelName> = [
  'All',
  'YouTube',
  'TikTok',
  'Instagram',
];

export function AttributionView({
  state,
  activeChannel,
  onSetChannel,
  onOpenDealInStudio,
}: AttributionViewProps) {
  const [activeWeekIdx, setActiveWeekIdx] = useState<number>(11);

  const deals =
    activeChannel === 'All'
      ? state.deals
      : state.deals.filter((d) => d.channel === activeChannel);

  const totalRevUSD = deals.reduce((sum, d) => sum + Number(d.amountUSD || 0), 0);
  const channelObj = state.platforms.find((p) => p.name === activeChannel);
  const multiplier = channelMultiplier(activeChannel);

  const selectedWeek = WEEKLY_SERIES[activeWeekIdx] || WEEKLY_SERIES[WEEKLY_SERIES.length - 1];
  const weekFollowers = Math.round(selectedWeek.growth * 6 * multiplier);
  const weekRevStr = formatMoney(
    selectedWeek.revUSD * multiplier,
    state.currency,
    state.privacyMasked,
    0,
  );

  return (
    <section
      aria-label="Platform Attribution"
      className="max-w-[1260px] mx-auto px-3 sm:px-6 pt-5 pb-16 space-y-6"
    >
      {/* Header + Channel Filter */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-900/12 dark:border-white/15 pb-5">
        <div>
          <p className="text-xs font-mono-ledger text-blue-700 dark:text-[#80BAFF]">
            Audience Velocity · Sponsorship ROI
          </p>
          <h1 className="font-display text-2xl sm:text-4xl font-bold text-slate-900 dark:text-white mt-1">
            Platform Attribution
          </h1>
          <p className="text-sm text-slate-600 dark:text-zinc-200/90 mt-1.5 max-w-2xl">
            Correlate 7-day follower growth spikes and engagement rates directly with closed
            brand deal revenue.
          </p>
        </div>

        <div
          className="jutes-glass rounded-full p-1 flex items-center gap-1 self-start md:self-auto overflow-x-auto max-w-full"
          role="group"
          aria-label="Filter attribution by channel"
        >
          {CHANNEL_OPTIONS.map((ch) => {
            const active = activeChannel === ch;
            return (
              <button
                key={ch}
                type="button"
                onClick={() => onSetChannel(ch)}
                aria-pressed={active}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold min-h-[38px] whitespace-nowrap shrink-0 transition-all active:scale-[0.97] cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-[#070709]'
                    : 'text-slate-700 hover:text-slate-950 hover:bg-slate-900/[0.06] dark:text-zinc-300 dark:hover:text-white dark:hover:bg-white/10'
                }`}
              >
                {ch === 'All' ? 'All Channels' : ch}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <HoverGlowCard className="card-balance rounded-[22px] p-5">
          <div className="relative z-20">
            <span className="text-xs text-white/85">Attributed Revenue</span>
            <div
              data-testid="attr-kpi-revenue"
              className="dot-numeral text-2xl sm:text-3xl text-white mt-2"
            >
              {formatMoney(totalRevUSD, state.currency, state.privacyMasked, 0)}
            </div>
            <span className="text-[11px] font-mono-ledger text-white/80 mt-1.5 block">
              {deals.length} linked {deals.length === 1 ? 'campaign' : 'campaigns'}
            </span>
          </div>
        </HoverGlowCard>

        <HoverGlowCard className="jutes-glass rounded-[22px] p-5">
          <div className="relative z-20">
            <span className="text-xs text-slate-600 dark:text-zinc-200">
              7-Day Follower Velocity
            </span>
            <div className="dot-numeral text-2xl sm:text-3xl text-emerald-700 dark:text-emerald-300 mt-2">
              {channelObj ? channelObj.delta : '+435'}
            </div>
            <span className="text-[11px] font-mono-ledger text-slate-600 dark:text-zinc-300 mt-1.5 block">
              {channelObj ? channelObj.followers : '1.23M total audience'}
            </span>
          </div>
        </HoverGlowCard>

        <HoverGlowCard className="jutes-glass rounded-[22px] p-5">
          <div className="relative z-20">
            <span className="text-xs text-slate-600 dark:text-zinc-200">Avg Engagement Rate</span>
            <div className="dot-numeral text-2xl sm:text-3xl text-slate-900 dark:text-white mt-2">
              {channelObj ? channelObj.engagement : '7.1%'}
            </div>
            <span className="text-[11px] font-mono-ledger text-slate-600 dark:text-zinc-300 mt-1.5 block">
              Cross-format average
            </span>
          </div>
        </HoverGlowCard>

        <HoverGlowCard className="card-upcoming rounded-[22px] p-5">
          <div className="relative z-20">
            <span className="text-xs text-white/85">Effective Sponsorship CPM</span>
            <div className="dot-numeral text-2xl sm:text-3xl text-white mt-2">
              {formatMoney(
                effectiveCpmUSD(activeChannel),
                state.currency,
                state.privacyMasked,
                2,
              )}
            </div>
            <span className="text-[11px] font-mono-ledger text-white/80 mt-1.5 block">
              Per 1,000 campaign views
            </span>
          </div>
        </HoverGlowCard>
      </div>

      {/* 12-Week Chart */}
      <HoverGlowCard className="jutes-glass rounded-[24px] p-5 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 relative z-20">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              12-Week Audience Velocity vs. Closed Deal Revenue
            </h2>
            <p
              data-testid="attr-chart-readout"
              className="text-xs font-mono-ledger text-slate-600 dark:text-zinc-300 mt-1"
            >
              {selectedWeek.week} · +{weekFollowers} followers · {weekRevStr} deal revenue
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono-ledger shrink-0">
            <span className="flex items-center gap-1.5 text-slate-700 dark:text-zinc-200">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FF1E7A]" aria-hidden="true" />
              Follower Velocity
            </span>
            <span className="flex items-center gap-1.5 text-slate-700 dark:text-zinc-200">
              <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB] dark:bg-[#60A5FA]" aria-hidden="true" />
              Deal Revenue
            </span>
          </div>
        </div>

        <div
          className="relative z-20 grid grid-cols-12 gap-1.5 sm:gap-3 pt-4 pb-1 items-end h-[220px]"
          role="group"
          aria-label="12 week follower velocity and deal revenue chart"
        >
          {WEEKLY_SERIES.map((pt, idx) => {
            const revHeight = Math.max(14, Math.round((pt.revUSD / 22000) * 100));
            const isActive = idx === activeWeekIdx;
            const followers = Math.round(pt.growth * 6 * multiplier);
            const revLabel = formatMoney(
              pt.revUSD * multiplier,
              state.currency,
              state.privacyMasked,
              0,
            );
            return (
              <button
                key={pt.week}
                type="button"
                onClick={() => setActiveWeekIdx(idx)}
                onMouseEnter={() => setActiveWeekIdx(idx)}
                onFocus={() => setActiveWeekIdx(idx)}
                aria-label={`${pt.week}: +${followers} followers, ${revLabel} deal revenue`}
                aria-pressed={isActive}
                className={`h-full flex flex-col items-center justify-end gap-2 rounded-xl p-1 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-slate-900/[0.06] dark:bg-white/[0.06]'
                    : 'hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.03]'
                }`}
              >
                <div className="w-full flex items-end justify-center gap-0.5 sm:gap-1 h-[168px]">
                  <div
                    className={`w-1.5 sm:w-2.5 rounded-full bg-[#FF1E7A] transition-opacity ${
                      isActive ? 'opacity-100' : 'opacity-65'
                    }`}
                    style={{ height: `${pt.growth}%` }}
                  />
                  <div
                    className={`w-1.5 sm:w-2.5 rounded-full bg-[#2563EB] dark:bg-[#60A5FA] transition-opacity ${
                      isActive ? 'opacity-100' : 'opacity-65'
                    }`}
                    style={{ height: `${revHeight}%` }}
                  />
                </div>
                <span
                  className={`text-[10px] font-mono-ledger ${
                    isActive
                      ? 'text-slate-900 dark:text-white font-semibold'
                      : 'text-slate-500 dark:text-zinc-400'
                  }`}
                >
                  {pt.week}
                </span>
              </button>
            );
          })}
        </div>
      </HoverGlowCard>

      {/* Campaign Attribution Matrix Table */}
      <div className="jutes-glass rounded-[24px] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Campaign Attribution Matrix
          </h2>
          <span className="text-xs font-mono-ledger text-slate-600 dark:text-zinc-300">
            Showing {deals.length} {activeChannel === 'All' ? 'total' : activeChannel} deals
          </span>
        </div>

        {deals.length === 0 ? (
          <div className="py-10 text-center space-y-3">
            <p className="text-sm text-slate-600 dark:text-zinc-400">
              No sponsorship campaigns are attributed to {activeChannel} yet.
            </p>
            <button
              type="button"
              onClick={() => onSetChannel('All')}
              className="px-4 py-2 rounded-full bg-slate-900 text-white dark:bg-white dark:text-[#070709] text-xs font-semibold min-h-[40px] cursor-pointer"
            >
              Show All Channels
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-900/10 dark:border-white/10 text-[11px] font-mono-ledger text-slate-600 dark:text-zinc-400">
                  <th className="py-3 pr-4 font-medium">Brand Deal</th>
                  <th className="py-3 px-4 font-medium">Channel</th>
                  <th className="py-3 px-4 font-medium">Growth Lift</th>
                  <th className="py-3 px-4 font-medium">Reach</th>
                  <th className="py-3 px-4 font-medium text-right">Attributed Value</th>
                  <th className="py-3 pl-4 font-medium text-right">Studio</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/[0.07] dark:divide-white/[0.06]">
                {deals.map((deal) => {
                  const pObj = state.platforms.find((p) => p.name === deal.channel);
                  return (
                    <tr
                      key={deal.id}
                      className="hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="py-3.5 pr-4">
                        <div className="font-display font-bold text-slate-900 dark:text-white">
                          {deal.brand}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-zinc-400">
                          {deal.campaign}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5 whitespace-nowrap">
                          <PlatformGlyph channel={deal.channel} className="w-4 h-4" />
                          <span className="font-mono-ledger text-xs text-slate-700 dark:text-zinc-200">
                            {deal.channel}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono-ledger text-xs text-emerald-700 dark:text-emerald-300 font-semibold whitespace-nowrap">
                        {pObj ? `${pObj.delta} / wk` : '+120 / wk'}
                      </td>
                      <td className="py-3.5 px-4 dot-numeral text-sm text-slate-700 dark:text-zinc-200 whitespace-nowrap">
                        {deal.views}
                      </td>
                      <td className="py-3.5 px-4 dot-numeral text-base text-slate-900 dark:text-white text-right whitespace-nowrap">
                        {formatMoney(deal.amountUSD, state.currency, state.privacyMasked, 0)}
                      </td>
                      <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenDealInStudio(deal.id)}
                          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-slate-900/[0.06] hover:bg-slate-900 hover:text-white dark:bg-white/10 dark:hover:bg-white dark:hover:text-[#070709] text-slate-800 dark:text-white text-xs font-semibold transition-colors min-h-[38px] cursor-pointer"
                        >
                          <span>Open in Studio</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
