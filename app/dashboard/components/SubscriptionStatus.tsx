// =============================================================================
// SubscriptionStatus — Redesigned with design system
// =============================================================================

'use client';

import Link from 'next/link';
import type { Subscription } from '@/lib/types/database';

interface SubscriptionStatusProps {
  subscription: Subscription | null;
}

const BADGE_MAP: Record<string, string> = {
  active: 'badge-success',
  trialing: 'badge-info',
  past_due: 'badge-warning',
  canceled: 'badge-error',
  incomplete: 'badge-warning',
  paused: 'badge-warning',
};

export default function SubscriptionStatus({ subscription }: SubscriptionStatusProps) {
  if (!subscription) {
    return (
    <div className="card-glass p-6 sm:p-8">
        <h2 className="font-monument text-xl tracking-wide mb-4">MEMBERSHIP</h2>
        <p className="text-sm text-[var(--color-text-secondary)] mb-6 font-light">No active allocation detected.</p>
        <Link href="/subscribe" className="btn-primary w-full">
          Initialize Allocation
        </Link>
      </div>
    );
  }

  const badgeClass = BADGE_MAP[subscription.status] ?? 'badge-warning';

  return (
    <div className="card-glass p-6 sm:p-8 relative">
      <div className="flex items-center justify-between mb-8">
        <h2 className="font-monument text-xl tracking-wide text-white">MEMBERSHIP</h2>
        <span className={`badge ${badgeClass} !bg-white/5 !border-white/10 text-[10px] tracking-widest`}>
          {subscription.status.toUpperCase()}
        </span>
      </div>

      <div className="space-y-4 text-sm font-light">
        <div className="flex justify-between items-center border-b border-[var(--color-border)] pb-3">
          <span className="text-[var(--color-text-secondary)] uppercase tracking-wider text-xs">Plan</span>
          <span className="font-medium capitalize text-white">{subscription.plan}</span>
        </div>

        {subscription.current_period_end && (
          <div className="flex justify-between items-center border-b border-[var(--color-border)] pb-3">
            <span className="text-[var(--color-text-secondary)] uppercase tracking-wider text-xs">Renews On</span>
            <span className="font-mono text-[var(--color-text-secondary)]" suppressHydrationWarning>
              {new Date(subscription.current_period_end).toLocaleDateString()}
            </span>
          </div>
        )}

        {subscription.plan === 'monthly' && (
          <div className="flex justify-between items-center border-b border-[var(--color-border)] pb-3">
            <span className="text-[var(--color-text-secondary)] uppercase tracking-wider text-xs">Premium fee</span>
            <span className="font-mono text-white">£9.99<span className="text-[var(--color-text-tertiary)]">/mo</span></span>
          </div>
        )}
        {subscription.plan === 'yearly' && (
          <div className="flex justify-between items-center border-b border-[var(--color-border)] pb-3">
            <span className="text-[var(--color-text-secondary)] uppercase tracking-wider text-xs">Premium fee</span>
            <span className="font-mono text-white">£89.99<span className="text-[var(--color-text-tertiary)]">/yr</span></span>
          </div>
        )}
      </div>

      {subscription.cancel_at_period_end && (
        <div className="alert alert-warning mt-6 !bg-[var(--color-warning)]/10 !border-[var(--color-warning)]/20 !text-xs">
          <span>⚠</span>
          <span className="uppercase tracking-wider">Access revokes at period end</span>
        </div>
      )}
    </div>
  );
}
