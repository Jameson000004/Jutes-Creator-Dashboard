import { ChannelName } from '../types/jutes';

export function PlatformGlyph({
  channel,
  className = 'w-5 h-5',
}: {
  channel: ChannelName;
  className?: string;
}) {
  if (channel === 'YouTube') {
    return (
      <span
        className="w-9 h-9 rounded-xl bg-[#FF1E2D]/12 dark:bg-[#FF1E2D]/15 border border-[#FF1E2D]/25 dark:border-[#FF1E2D]/30 flex items-center justify-center shrink-0"
        aria-hidden="true"
      >
        <svg className={className} viewBox="0 0 24 24" fill="none">
          <rect x="2" y="5" width="20" height="14" rx="4" fill="#EF233C" />
          <path d="M10 9.5L15 12L10 14.5V9.5Z" fill="#F8FAFC" />
        </svg>
      </span>
    );
  }
  if (channel === 'TikTok') {
    return (
      <span
        className="w-9 h-9 rounded-xl bg-slate-900/[0.06] dark:bg-white/[0.07] border border-slate-900/12 dark:border-white/15 text-slate-900 dark:text-white flex items-center justify-center shrink-0"
        aria-hidden="true"
      >
        <svg className={className} viewBox="0 0 24 24" fill="currentColor">
          <path d="M16.5 3c.5 2.4 2 4 4.5 4.4v3c-1.7 0-3.2-.5-4.5-1.5v6.2c0 3.6-2.9 6.4-6.4 6.4a6.4 6.4 0 0 1 0-12.8c.5 0 1 .1 1.4.2v3.3a3.1 3.1 0 1 0 1.8 2.9V3h3.2Z" />
        </svg>
      </span>
    );
  }
  return (
    <span
      className="w-9 h-9 rounded-xl bg-[#FF1E7A]/12 dark:bg-[#FF1E7A]/15 border border-[#FF1E7A]/25 dark:border-[#FF1E7A]/30 text-[#C01868] dark:text-[#F8FAFC] flex items-center justify-center shrink-0"
      aria-hidden="true"
    >
      <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
        <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
        <circle cx="12" cy="12" r="3.8" />
        <circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" />
      </svg>
    </span>
  );
}

export function SponsorEmblem({ brand }: { brand: string }) {
  const lower = brand.toLowerCase();
  if (lower.includes('adidas')) {
    return (
      <svg className="w-6 h-5 text-white/95" viewBox="0 0 28 20" fill="currentColor" aria-hidden="true">
        <path d="M3 18L7.5 10.5L11.8 18H3Z" />
        <path d="M10.4 18L15.6 9L20.8 18H10.4Z" />
        <path d="M17.2 18L23 7.5L26 12.8L22.9 18H17.2Z" />
      </svg>
    );
  }
  return (
    <span className="font-display font-bold text-sm tracking-tight text-white/95">
      {brand.slice(0, 2).toUpperCase()}
    </span>
  );
}
