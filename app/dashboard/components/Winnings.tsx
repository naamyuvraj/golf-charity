// =============================================================================
// Winnings — Redesigned with design system + total winnings overview
// =============================================================================

'use client';

import { useState, useTransition } from 'react';
import { uploadScoreProof } from '../actions';
import type { DrawResult, WinnerVerification } from '@/lib/types/database';

interface WinningsProps {
  results: (DrawResult & { draw?: { draw_date: string; status: string } })[];
  verifications: Record<string, WinnerVerification>;
}

const TIER_LABELS: Record<string, string> = {
  five_match: '5-Match 🏆',
  four_match: '4-Match 🥈',
  three_match: '3-Match 🥉',
};

const TIER_BADGE: Record<string, string> = {
  five_match: 'badge-warning',
  four_match: 'badge-info',
  three_match: 'badge-success',
};

const VERIFICATION_BADGE: Record<string, string> = {
  pending: 'badge-warning',
  approved: 'badge-success',
  rejected: 'badge-error',
  paid: 'badge-info',
};

export default function Winnings({ results, verifications }: WinningsProps) {
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  const winningResults = results.filter((r) => r.tier !== null);
  const totalWon = results.reduce((sum, r) => sum + (r.prize_amount || 0), 0);
  const paidAmount = Object.values(verifications)
    .filter(v => v.status === 'paid')
    .reduce((sum, v) => {
      const result = results.find(r => r.id === v.draw_result_id);
      return sum + (result?.prize_amount || 0);
    }, 0);

  function handleUploadProof(formData: FormData) {
    setMessage(null);
    startTransition(async () => {
      const result = await uploadScoreProof(formData);
      if (result.success) {
        setMessage('Proof uploaded. Awaiting admin review.');
      } else {
        setMessage(result.error ?? 'Upload failed.');
      }
    });
  }

  return (
    <div className="card-glass p-6 sm:p-8">
      <h2 className="font-monument text-xl tracking-wide mb-6 text-white">VAULT HISTORY</h2>

      {/* Total Winnings Overview */}
      {totalWon > 0 && (
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="p-4 rounded-lg bg-black/20 border border-[var(--color-gold)]/20 text-center relative overflow-hidden">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-16 h-16 bg-[var(--color-gold-glow)] blur-[25px] pointer-events-none" />
            <div className="font-monument text-2xl text-[var(--color-gold)] relative z-10">£{totalWon.toFixed(2)}</div>
            <div className="text-[10px] uppercase tracking-widest text-[var(--color-text-tertiary)] mt-1 relative z-10">Gross Yield</div>
          </div>
          <div className="p-4 rounded-lg bg-black/20 border border-[var(--color-emerald)]/20 text-center relative overflow-hidden">
             <div className="absolute top-0 left-1/2 -translate-x-1/2 w-16 h-16 bg-[var(--color-emerald-glow)] blur-[25px] pointer-events-none" />
            <div className="font-monument text-2xl text-[var(--color-emerald)] relative z-10">£{paidAmount.toFixed(2)}</div>
            <div className="text-[10px] uppercase tracking-widest text-[var(--color-text-tertiary)] mt-1 relative z-10">Realised</div>
          </div>
        </div>
      )}

      {message && (
        <div className="alert alert-success mb-3"><span>✓</span><span>{message}</span></div>
      )}

      {results.length === 0 ? (
        <p className="text-sm text-[var(--color-text-secondary)] font-light">No draw portfolio entries detected.</p>
      ) : (
        <div className="space-y-3">
          {results.map((r) => {
            const verification = verifications[r.id];
            return (
              <div
                key={r.id}
                className="p-4 rounded-lg bg-black/20 border border-[var(--color-border-subtle)]"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono text-[var(--color-text-secondary)]">
                    {r.draw?.draw_date ?? '—'}
                  </span>
                  {r.tier && (
                    <span className={`badge ${TIER_BADGE[r.tier] ?? 'badge-info'} !bg-white/5 !border-white/10 !text-[10px]`}>
                      {TIER_LABELS[r.tier]}
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm">
                    {r.matched_count}/5 MATCH
                  </span>
                  <div className="flex items-center gap-3">
                    {r.prize_amount > 0 && (
                      <span className="font-monument text-lg text-[var(--color-gold)]">
                        £{r.prize_amount.toFixed(2)}
                      </span>
                    )}
                    {verification && (
                      <span className={`badge ${VERIFICATION_BADGE[verification.status]} !bg-white/5 !border-white/10 !text-[10px]`}>
                        {verification.status}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Proof Upload for Unverified Wins */}
          {winningResults
            .filter((r) => !verifications[r.id])
            .map((r) => (
              <div key={`upload-${r.id}`} className="p-4 rounded-lg bg-[var(--color-gold-glow)]/10 border border-[var(--color-gold)]/30 mt-4">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--color-text-secondary)] mb-3">
                  Verification Required {r.draw?.draw_date}
                </p>
                <form action={handleUploadProof} className="flex gap-3 items-end">
                  <input type="hidden" name="drawResultId" value={r.id} />
                  <div className="flex-1">
                    <input
                      name="proofImage"
                      type="file"
                      accept="image/*"
                      required
                      className="w-full text-xs font-mono file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-[var(--color-gold)] file:text-black hover:file:bg-[#E5C354] transition-colors"
                    />
                  </div>
                  <button type="submit" disabled={isPending} className="btn-primary !py-2 !px-4 !text-xs">
                    {isPending ? 'Syncing…' : 'Submit'}
                  </button>
                </form>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
