// =============================================================================
// CharitySection — Redesigned with design system
// =============================================================================

'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { updateCharityPercentage } from '../actions';

interface CharitySectionProps {
  charity: {
    id: string;
    charity_id: string;
    donation_pct: number;
    charity: { name: string; category: string | null };
  } | null;
}

export default function CharitySection({ charity }: CharitySectionProps) {
  const [donationPct, setDonationPct] = useState<number>(charity?.donation_pct ?? 10);
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  function handleUpdate(formData: FormData) {
    setMessage(null);
    startTransition(async () => {
      const result = await updateCharityPercentage(formData);
      if (result.success) {
        setMessage('Donation percentage updated.');
      } else {
        setMessage(result.error ?? 'Update failed.');
      }
    });
  }

  if (!charity) {
    return (
    <div className="card-glass p-6 sm:p-8">
        <h2 className="font-monument text-xl tracking-wide mb-4 text-white">ALLOCATION</h2>
        <p className="text-sm text-[var(--color-text-secondary)] mb-6 font-light">
          No philanthropic target selected. Initialize directory to assign allocation.
        </p>
        <Link href="/charities" className="btn-ghost w-full hover:!border-[var(--color-gold)] hover:!text-[var(--color-gold)]">
          <span className="text-[var(--color-emerald)] mr-2">▣</span> Access Directory
        </Link>
      </div>
    );
  }

  return (
    <div className="card-glass p-6 sm:p-8">
      <h2 className="font-monument text-xl tracking-wide mb-6 text-white">ALLOCATION</h2>

      {/* Charity Info */}
      <div className="flex items-center gap-4 p-4 rounded-lg bg-black/20 border border-[var(--color-border-subtle)] mb-6">
        <div className="w-12 h-12 rounded-full bg-[var(--color-emerald-glow)] border border-[var(--color-emerald)]/20 flex items-center justify-center text-xl shadow-[0_0_20px_rgba(16,185,129,0.2)] mb-4 shrink-0">
          ◇
        </div>
        <div>
          <p className="font-monument text-sm text-white">{charity.charity.name}</p>
          {charity.charity.category && (
            <p className="text-[10px] uppercase tracking-widest text-[var(--color-text-tertiary)] mt-1">{charity.charity.category}</p>
          )}
        </div>
      </div>

      {/* Donation % Adjustment */}
      <div className="pt-4 border-t border-[var(--color-border)]">
        <form action={handleUpdate} className="space-y-4">
          <input type="hidden" name="selectionId" value={charity.id} />
          <label htmlFor="donation-pct" className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
            Distribution Ratio (Min 10%)
          </label>
          <div className="flex gap-3 items-center">
            <div className="relative">
              <input
                id="donation-pct"
                name="donationPct"
                type="number"
                min={10}
                max={100}
                step={1}
                value={donationPct}
                onChange={(e) => setDonationPct(Number(e.target.value))}
                className="input font-mono !w-24 pl-4 pr-8 !bg-black/30"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)] font-mono">%</span>
            </div>
            <button type="submit" disabled={isPending} className="btn-primary !py-2.5 !px-5 text-xs">
              {isPending ? 'Syncing…' : 'Sync'}
            </button>
          </div>
        </form>
      </div>

      {message && <p className="text-xs text-[var(--color-success)] mt-4">✓ {message}</p>}

      <Link href="/charities" className="inline-block mt-6 text-[10px] font-semibold tracking-widest uppercase text-[var(--color-gold)] hover:text-white transition-colors">
        Shift Allocation ↗
      </Link>
    </div>
  );
}
