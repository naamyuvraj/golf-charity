// =============================================================================
// DrawControl — Redesigned with design system (PRD §07)
// =============================================================================

'use client';

import { useState, useTransition } from 'react';
import {
  simulateDrawAction,
  publishDrawAction,
  executeLiveDrawAction,
} from '../actions';
import type { Draw } from '@/lib/types/database';
import type { DrawEngineResult } from '@/lib/engine/draw';

interface DrawControlProps {
  existingDraws: Draw[];
}

const TIER_LABELS: Record<string, string> = {
  five_match: '5-Match (40%)',
  four_match: '4-Match (35%)',
  three_match: '3-Match (25%)',
};

export default function DrawControl({ existingDraws }: DrawControlProps) {
  const [isPending, startTransition] = useTransition();
  const [simulationResult, setSimulationResult] = useState<DrawEngineResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function handleSimulate(formData: FormData) {
    setError(null); setSuccess(null); setSimulationResult(null);
    startTransition(async () => {
      const result = await simulateDrawAction(formData);
      if (result.success) {
        setSimulationResult(result as DrawEngineResult);
        setSuccess('Simulation complete. Review results below.');
      } else { setError(result.error ?? 'Simulation failed.'); }
    });
  }

  function handlePublish(drawId: string) {
    setError(null); setSuccess(null);
    startTransition(async () => {
      const result = await publishDrawAction(drawId);
      if (result.success) {
        setSuccess('Draw published! Results visible to subscribers.');
        setSimulationResult(null);
      } else { setError(result.error ?? 'Publish failed.'); }
    });
  }

  function handleLiveDraw(formData: FormData) {
    setError(null); setSuccess(null); setSimulationResult(null);
    startTransition(async () => {
      const result = await executeLiveDrawAction(formData);
      if (result.success) {
        setSimulationResult(result as DrawEngineResult);
        setSuccess('Live draw executed and published.');
      } else { setError(result.error ?? 'Live draw failed.'); }
    });
  }

  const defaultDate = new Date();
  defaultDate.setDate(1);
  const defaultDateStr = defaultDate.toISOString().split('T')[0];

  return (
    <div className="space-y-6">
      {/* Configuration */}
      <div className="card-static p-5">
        <h2 className="text-lg font-bold mb-3">Draw Control</h2>

        {error && <div className="alert alert-error mb-3"><span>⚠</span><span>{error}</span></div>}
        {success && <div className="alert alert-success mb-3"><span>✓</span><span>{success}</span></div>}

        <form className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="draw-date" className="block text-xs font-medium mb-1 text-[var(--color-text-secondary)]">Draw Date</label>
              <input id="draw-date" name="drawDate" type="date" defaultValue={defaultDateStr} className="input" />
            </div>
            <div>
              <label htmlFor="draw-type" className="block text-xs font-medium mb-1 text-[var(--color-text-secondary)]">Draw Type</label>
              <select id="draw-type" name="drawType" defaultValue="random" className="input">
                <option value="random">Random</option>
                <option value="algorithmic">Algorithmic</option>
              </select>
            </div>
            <div>
              <label htmlFor="pool-amount" className="block text-xs font-medium mb-1 text-[var(--color-text-secondary)]">Prize Pool (£)</label>
              <input id="pool-amount" name="totalPoolAmount" type="number" min={0} step={0.01} defaultValue={1000} className="input" />
            </div>
            <div>
              <label htmlFor="country-code" className="block text-xs font-medium mb-1 text-[var(--color-text-secondary)]">Country</label>
              <input id="country-code" name="countryCode" type="text" maxLength={2} defaultValue="GB" className="input" />
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <button type="submit" formAction={handleSimulate} disabled={isPending} className="btn-secondary !py-2 !px-4 !text-xs">
              {isPending ? 'Running…' : '🔬 Simulate'}
            </button>
            <button type="submit" formAction={handleLiveDraw} disabled={isPending} className="btn-primary !py-2 !px-4 !text-xs">
              {isPending ? 'Running…' : '🚀 Live Draw'}
            </button>
          </div>
        </form>
      </div>

      {/* Simulation Results */}
      {simulationResult && (
        <div className="card-static p-5 animate-fade-in">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold">
              {simulationResult.isSimulation ? '🔬 Simulation Results' : '✅ Live Results'}
            </h3>
            {simulationResult.isSimulation && simulationResult.draw?.id && (
              <button onClick={() => handlePublish(simulationResult.draw!.id!)} disabled={isPending} className="btn-primary !py-1.5 !px-3 !text-xs">
                {isPending ? 'Publishing…' : '📢 Publish'}
              </button>
            )}
          </div>

          {/* Stats */}
          <div className="grid grid-cols-4 gap-3 mb-4">
            {[
              { value: simulationResult.stats.eligibleSubscribers, label: 'Eligible' },
              { value: simulationResult.stats.totalWinners, label: 'Winners' },
              { value: `£${simulationResult.stats.totalPrizeDistributed.toFixed(2)}`, label: 'Distributed' },
              { value: `£${simulationResult.stats.rolloverToNextMonth.toFixed(2)}`, label: 'Rollover' },
            ].map((s, i) => (
              <div key={i} className="p-3 rounded-lg bg-[var(--color-bg)] border border-[var(--color-border-subtle)] text-center">
                <div className="text-xl font-bold gradient-text">{s.value}</div>
                <div className="text-xs text-[var(--color-text-secondary)]">{s.label}</div>
              </div>
            ))}
          </div>

          {/* Winning Numbers */}
          <div className="mb-4">
            <h4 className="text-xs font-semibold mb-2 text-[var(--color-text-secondary)]">Winning Numbers</h4>
            <div className="flex gap-2">
              {simulationResult.winningNumbers.map((n, i) => (
                <span key={i} className="w-10 h-10 rounded-full bg-[var(--color-primary)] text-white flex items-center justify-center font-bold text-sm">
                  {n}
                </span>
              ))}
            </div>
          </div>

          {/* Tier Breakdown */}
          <div className="mb-4 overflow-x-auto">
            <h4 className="text-xs font-semibold mb-2 text-[var(--color-text-secondary)]">Tier Breakdown</h4>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--color-border)]">
                  <th className="text-left py-2 text-xs font-medium text-[var(--color-text-secondary)]">Tier</th>
                  <th className="text-right py-2 text-xs font-medium text-[var(--color-text-secondary)]">Total</th>
                  <th className="text-right py-2 text-xs font-medium text-[var(--color-text-secondary)]">Winners</th>
                  <th className="text-right py-2 text-xs font-medium text-[var(--color-text-secondary)]">Per Winner</th>
                  <th className="text-right py-2 text-xs font-medium text-[var(--color-text-secondary)]">Claimed</th>
                </tr>
              </thead>
              <tbody>
                {simulationResult.tierResults.map((tr) => (
                  <tr key={tr.tier} className="border-b border-[var(--color-border-subtle)]">
                    <td className="py-2 text-sm">{TIER_LABELS[tr.tier]}</td>
                    <td className="py-2 text-right font-mono">£{tr.totalAmount.toFixed(2)}</td>
                    <td className="py-2 text-right">{tr.winnerCount}</td>
                    <td className="py-2 text-right font-mono">
                      {tr.isClaimed ? `£${tr.perWinnerAmount.toFixed(2)}` : '—'}
                    </td>
                    <td className="py-2 text-right">{tr.isClaimed ? '✅' : '❌ rollover'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Draw History */}
      <div className="card-static p-5">
        <h3 className="font-bold mb-3">Draw History</h3>
        {existingDraws.length === 0 ? (
          <p className="text-sm text-[var(--color-text-secondary)]">No draws executed yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--color-border)]">
                  <th className="text-left py-2 text-xs font-medium text-[var(--color-text-secondary)]">Date</th>
                  <th className="text-left py-2 text-xs font-medium text-[var(--color-text-secondary)]">Status</th>
                  <th className="text-left py-2 text-xs font-medium text-[var(--color-text-secondary)]">Type</th>
                  <th className="text-right py-2 text-xs font-medium text-[var(--color-text-secondary)]">Pool</th>
                  <th className="text-right py-2 text-xs font-medium text-[var(--color-text-secondary)]">Subscribers</th>
                </tr>
              </thead>
              <tbody>
                {existingDraws.map((d) => (
                  <tr key={d.id} className="border-b border-[var(--color-border-subtle)]">
                    <td className="py-2">{d.draw_date}</td>
                    <td className="py-2">
                      <span className={`badge ${d.status === 'published' ? 'badge-success' : d.status === 'simulated' ? 'badge-warning' : 'badge-info'} !text-[10px]`}>
                        {d.status}
                      </span>
                    </td>
                    <td className="py-2 capitalize">{d.draw_type ?? '—'}</td>
                    <td className="py-2 text-right font-mono">£{d.total_pool_amount?.toFixed(2) ?? '0.00'}</td>
                    <td className="py-2 text-right">{d.eligible_subscriber_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
