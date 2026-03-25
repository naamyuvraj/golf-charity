// =============================================================================
// ParticipationSummary — PRD §10: draws entered, upcoming draws
// =============================================================================

'use client';

interface ParticipationSummaryProps {
  drawsEntered: number;
  totalDraws: number;
  nextDrawDate: string | null;
  totalWinnings: number;
}

export default function ParticipationSummary({
  drawsEntered,
  totalDraws,
  nextDrawDate,
  totalWinnings,
}: ParticipationSummaryProps) {
  return (
    <div className="card-glass p-6 sm:p-8">
      <h2 className="font-monument text-xl tracking-wide mb-6 text-white">ENGAGEMENT</h2>

      <div className="grid grid-cols-2 gap-4">
        <div className="p-4 rounded-lg bg-black/20 border border-[var(--color-emerald)]/20 text-center relative overflow-hidden">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-16 h-16 bg-[var(--color-emerald-glow)] blur-[25px] pointer-events-none" />
          <div className="font-monument text-3xl text-[var(--color-emerald)] relative z-10">{drawsEntered}</div>
          <div className="text-[10px] uppercase tracking-widest text-[var(--color-text-tertiary)] mt-1 relative z-10">Draws Entered</div>
        </div>

        <div className="p-4 rounded-lg bg-black/20 border border-[var(--color-gold)]/20 text-center relative overflow-hidden">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-16 h-16 bg-[var(--color-gold-glow)] blur-[25px] pointer-events-none" />
          <div className="font-monument text-3xl text-[var(--color-gold)] relative z-10">£{totalWinnings.toFixed(0)}</div>
          <div className="text-[10px] uppercase tracking-widest text-[var(--color-text-tertiary)] mt-1 relative z-10">Total Yield</div>
        </div>
      </div>

      {nextDrawDate && (
        <div className="mt-6 p-4 rounded-lg bg-black/30 border border-[var(--color-border)] text-center">
          <p className="text-[10px] font-semibold tracking-widest uppercase text-[var(--color-text-secondary)] mb-1">Next Scheduled Draw</p>
          <p className="font-mono text-sm text-white" suppressHydrationWarning>{new Date(nextDrawDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        </div>
      )}
    </div>
  );
}
