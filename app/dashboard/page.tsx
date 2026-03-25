// =============================================================================
// User Dashboard Page — Redesigned with all PRD §10 modules
// =============================================================================

import { requireAuthentication } from '@/lib/auth/guards';
import {
  fetchUserScores,
  fetchSubscription,
  fetchUserCharity,
  fetchUserDrawResults,
  fetchVerificationStatus,
  fetchParticipationData,
} from './actions';
import ScoreEntry from './components/ScoreEntry';
import SubscriptionStatus from './components/SubscriptionStatus';
import CharitySection from './components/CharitySection';
import Winnings from './components/Winnings';
import ParticipationSummary from './components/ParticipationSummary';
import type { WinnerVerification } from '@/lib/types/database';
import Link from 'next/link';

export default async function DashboardPage() {
  // Only require authentication — subscription status shown inline
  const { userId, profile } = await requireAuthentication();

  // Parallel data fetching
  const [scores, subscription, charity, drawResults, participation] = await Promise.all([
    fetchUserScores(),
    fetchSubscription(),
    fetchUserCharity(),
    fetchUserDrawResults(),
    fetchParticipationData(),
  ]);

  // Fetch verification status for winning results
  const verifications: Record<string, WinnerVerification> = {};
  const winningResults = drawResults.filter((r) => r.tier !== null);
  const verificationPromises = winningResults.map(async (r) => {
    const v = await fetchVerificationStatus(r.id);
    if (v) verifications[r.id] = v;
  });
  await Promise.all(verificationPromises);

  const isActive = subscription?.status === 'active';

  return (
    <main className="max-w-5xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-10 animate-fade-in-up">
        <h1 className="font-monument text-4xl mb-2 text-white">DASHBOARD</h1>
        <p className="text-[var(--color-text-secondary)] font-light">
          Welcome back, {profile.display_name ?? profile.full_name ?? 'Golfer'}
        </p>
      </div>

      {/* Subscribe Banner for inactive users */}
      {!isActive && (
        <div className="card-glass p-8 mb-8 border-2 border-[var(--color-gold)]/50 shadow-[0_0_30px_rgba(212,175,55,0.1)] animate-fade-in-up">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
            <div className="flex-1">
              <h2 className="font-monument text-lg mb-2 text-[var(--color-gold)]">ALLOCATION REQUIRED</h2>
              <p className="text-sm text-[var(--color-text-secondary)] font-light leading-relaxed">
                Initialize an allocation to unlock performance tracking, vault access, and philanthropic distribution.
                Allocations start at £9.99/Mo.
              </p>
            </div>
            <Link href="/subscribe" className="btn-primary shrink-0">
              Initialize Allocation ↗
            </Link>
          </div>
        </div>
      )}

      {/* Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column — wider */}
        <div className="lg:col-span-2 space-y-6">
          <div className="animate-fade-in-up delay-100">
            <ScoreEntry initialScores={scores} />
          </div>

          <div className="animate-fade-in-up delay-300">
            <Winnings
              results={drawResults as any[]}
              verifications={verifications}
            />
          </div>
        </div>

        {/* Right Column — sidebar */}
        <div className="space-y-6">
          <div className="animate-fade-in-up delay-100">
            <SubscriptionStatus subscription={subscription} />
          </div>

          <div className="animate-fade-in-up delay-200">
            <ParticipationSummary
              drawsEntered={participation.drawsEntered}
              totalDraws={participation.totalDraws}
              nextDrawDate={participation.nextDrawDate}
              totalWinnings={participation.totalWinnings}
            />
          </div>

          <div className="animate-fade-in-up delay-300">
            <CharitySection charity={charity as any} />
          </div>
        </div>
      </div>
    </main>
  );
}
