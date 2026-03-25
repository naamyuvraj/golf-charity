// =============================================================================
// ScoreEntry — Redesigned with design system
// =============================================================================

'use client';

import { useState, useTransition } from 'react';
import { addScoreAction, deleteScoreAction } from '../actions';
import type { Score } from '@/lib/types/database';

interface ScoreEntryProps {
  initialScores: Score[];
}

export default function ScoreEntry({ initialScores }: ScoreEntryProps) {
  const [scores, setScores] = useState<Score[]>(initialScores);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function handleAddScore(formData: FormData) {
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const result = await addScoreAction(formData) as any;
      if (result.success) {
        setScores(result.scores);
        setSuccess(
          result.evictedCount > 0
            ? `Score added. ${result.evictedCount} oldest score(s) replaced (FIFO).`
            : 'Score added successfully.'
        );
      } else {
        setError(result.error ?? 'Failed to add score.');
      }
    });
  }

  function handleDelete(scoreId: string) {
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const result = await deleteScoreAction(scoreId) as any;
      if (result.success) {
        setScores(result.scores);
        setSuccess('Score deleted.');
      } else {
        setError(result.error ?? 'Failed to delete score.');
      }
    });
  }

  return (
    <div className="card-glass p-6 sm:p-8 relative overflow-hidden">
      <div className="flex items-center justify-between mb-6">
        <h2 className="font-monument text-xl tracking-wide">PERFORMANCE</h2>
        <span className="badge badge-gold !bg-white/5 !text-[var(--color-gold)] !border-[var(--color-gold)]/30">{scores.length}/5 SLOTS</span>
      </div>

      {/* Feedback */}
      {error && <div className="alert alert-error mb-3"><span>⚠</span><span>{error}</span></div>}
      {success && <div className="alert alert-success mb-3"><span>✓</span><span>{success}</span></div>}

      {/* Score cards */}
      {scores.length > 0 ? (
        <div className="space-y-2 mb-4">
          {scores.map((s, idx) => (
            <div
              key={s.id}
              className="flex items-center justify-between p-4 rounded-lg bg-black/20 border border-[var(--color-border-subtle)] group transition-all hover:border-[var(--color-gold)]/50 hover:bg-black/40"
            >
              <div className="flex items-center gap-4">
                <div className="w-8 h-8 rounded-full bg-[var(--color-gold-glow)] flex items-center justify-center text-xs font-monument text-[var(--color-gold)] border border-[var(--color-gold)]/20 shadow-[0_0_10px_rgba(212,175,55,0.1)]">
                  {idx + 1}
                </div>
                <div>
                  <span className="font-monument text-2xl text-white">{s.score}</span>
                  <span className="text-xs uppercase tracking-widest text-[var(--color-text-tertiary)] ml-2">pts</span>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <span className="text-xs text-[var(--color-text-secondary)] font-mono tracking-wider" suppressHydrationWarning>
                  {new Date(s.played_at).toLocaleDateString()}
                </span>
                <button
                  onClick={() => handleDelete(s.id)}
                  disabled={isPending}
                  className="text-xs text-[var(--color-error)] opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-30 hover:text-red-400"
                >
                  ✕
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-[var(--color-text-secondary)] mb-4">
          No scores yet. Add your first score below.
        </p>
      )}

      {/* Add Score Form */}
      <div className="mt-8 pt-6 border-t border-[var(--color-border)]">
        <form action={handleAddScore} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="score-input" className="block text-xs font-semibold uppercase tracking-wider mb-2 text-[var(--color-text-secondary)]">
                Stableford (1–45)
              </label>
              <input
                id="score-input"
                name="score"
                type="number"
                min={1}
                max={45}
                required
                className="input font-mono !bg-black/30"
                placeholder="00"
              />
            </div>
            <div>
              <label htmlFor="played-at-input" className="block text-xs font-semibold uppercase tracking-wider mb-2 text-[var(--color-text-secondary)]">
                Date Recorded
              </label>
              <input
                id="played-at-input"
                name="playedAt"
                type="date"
                required
                max={new Date().toISOString().split('T')[0]}
                className="input font-mono !bg-black/30"
              />
            </div>
          </div>
          <button type="submit" disabled={isPending} className="btn-primary w-full mt-2">
            {isPending ? 'Processing…' : 'Log Performance'}
          </button>
        </form>
      </div>

      <p className="text-[10px] uppercase tracking-widest text-[var(--color-text-tertiary)] mt-6 text-center">
        Only your 5 most recent scores are retained. FIFO strict enforced.
      </p>
    </div>
  );
}
