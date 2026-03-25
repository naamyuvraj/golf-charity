// =============================================================================
// Analytics — Admin reports (PRD §11)
// =============================================================================

'use client';

interface AnalyticsProps {
  totalUsers: number;
  activeSubscribers: number;
  totalPrizePool: number;
  totalCharityContributions: number;
  totalDraws: number;
  avgMatchRate: number;
}

export default function Analytics({
  totalUsers,
  activeSubscribers,
  totalPrizePool,
  totalCharityContributions,
  totalDraws,
  avgMatchRate,
}: AnalyticsProps) {
  return (
    <div className="card-static p-5">
      <h2 className="text-lg font-bold mb-4">Reports & Analytics</h2>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {/* Total Users */}
        <div className="p-4 rounded-lg bg-[var(--color-bg)] border border-[var(--color-border-subtle)] text-center">
          <div className="text-2xl font-bold gradient-text">{totalUsers}</div>
          <div className="text-xs text-[var(--color-text-secondary)]">Total Users</div>
        </div>

        {/* Active Subscribers */}
        <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200/50 text-center">
          <div className="text-2xl font-bold text-emerald-700">{activeSubscribers}</div>
          <div className="text-xs text-[var(--color-text-secondary)]">Active Subscribers</div>
        </div>

        {/* Total Prize Pool */}
        <div className="p-4 rounded-lg bg-amber-50 border border-amber-200/50 text-center">
          <div className="text-2xl font-bold text-amber-700">£{totalPrizePool.toFixed(0)}</div>
          <div className="text-xs text-[var(--color-text-secondary)]">Total Prize Pool</div>
        </div>

        {/* Charity Contributions */}
        <div className="p-4 rounded-lg bg-[var(--color-primary-50)] border border-teal-200/50 text-center">
          <div className="text-2xl font-bold text-[var(--color-primary)]">£{totalCharityContributions.toFixed(0)}</div>
          <div className="text-xs text-[var(--color-text-secondary)]">Charity Total</div>
        </div>

        {/* Total Draws */}
        <div className="p-4 rounded-lg bg-[var(--color-bg)] border border-[var(--color-border-subtle)] text-center">
          <div className="text-2xl font-bold gradient-text">{totalDraws}</div>
          <div className="text-xs text-[var(--color-text-secondary)]">Draws Run</div>
        </div>

        {/* Match Rate */}
        <div className="p-4 rounded-lg bg-[var(--color-bg)] border border-[var(--color-border-subtle)] text-center">
          <div className="text-2xl font-bold gradient-text">{avgMatchRate.toFixed(1)}%</div>
          <div className="text-xs text-[var(--color-text-secondary)]">Avg Match Rate</div>
        </div>
      </div>

      <div className="divider my-4" />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-3 rounded-lg bg-[var(--color-bg)]">
          <div className="text-xs font-medium text-[var(--color-text-secondary)] mb-1">Subscription Revenue (est)</div>
          <div className="font-bold">
            £{(activeSubscribers * 9.99).toFixed(2)}
            <span className="text-xs font-normal text-[var(--color-text-tertiary)]"> /month</span>
          </div>
        </div>
        <div className="p-3 rounded-lg bg-[var(--color-bg)]">
          <div className="text-xs font-medium text-[var(--color-text-secondary)] mb-1">Conversion Rate</div>
          <div className="font-bold">
            {totalUsers > 0 ? ((activeSubscribers / totalUsers) * 100).toFixed(1) : 0}%
            <span className="text-xs font-normal text-[var(--color-text-tertiary)]"> of users subscribed</span>
          </div>
        </div>
      </div>
    </div>
  );
}
