// =============================================================================
// VerificationPanel — Redesigned with design system (PRD §11)
// =============================================================================

'use client';

import { useState, useTransition, useEffect } from 'react';
import {
  fetchVerificationsByStatus,
  approveVerificationAction,
  rejectVerificationAction,
  markAsPaidAction,
} from '../actions';
import type { WinnerVerification, VerificationStatus } from '@/lib/types/database';

interface VerificationPanelProps {
  initialVerifications: (WinnerVerification & {
    profile?: { full_name: string; display_name: string };
  })[];
}

const STATUS_FILTERS: { value: VerificationStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'paid', label: 'Paid' },
];

const STATUS_BADGE: Record<string, string> = {
  pending: 'badge-warning',
  approved: 'badge-success',
  rejected: 'badge-error',
  paid: 'badge-info',
};

export default function VerificationPanel({ initialVerifications }: VerificationPanelProps) {
  const [verifications, setVerifications] = useState(initialVerifications);
  const [statusFilter, setStatusFilter] = useState<VerificationStatus | 'all'>('pending');
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  useEffect(() => {
    startTransition(async () => {
      const data = await fetchVerificationsByStatus(
        statusFilter === 'all' ? undefined : statusFilter
      );
      setVerifications(data as any[]);
    });
  }, [statusFilter]);

  function handleApprove(id: string) {
    setMessage(null);
    startTransition(async () => {
      const result = await approveVerificationAction(id);
      if (result.success) {
        setMessage('Verification approved.');
        const data = await fetchVerificationsByStatus(statusFilter === 'all' ? undefined : statusFilter);
        setVerifications(data as any[]);
      } else { setMessage(result.error ?? 'Approval failed.'); }
    });
  }

  function handleReject(id: string) {
    if (!rejectionReason.trim()) { setMessage('Provide a rejection reason.'); return; }
    setMessage(null);
    startTransition(async () => {
      const result = await rejectVerificationAction(id, rejectionReason);
      if (result.success) {
        setMessage('Verification rejected.');
        setRejectingId(null); setRejectionReason('');
        const data = await fetchVerificationsByStatus(statusFilter === 'all' ? undefined : statusFilter);
        setVerifications(data as any[]);
      } else { setMessage(result.error ?? 'Rejection failed.'); }
    });
  }

  function handleMarkPaid(id: string) {
    setMessage(null);
    startTransition(async () => {
      const result = await markAsPaidAction(id);
      if (result.success) {
        setMessage('Marked as paid.');
        const data = await fetchVerificationsByStatus(statusFilter === 'all' ? undefined : statusFilter);
        setVerifications(data as any[]);
      } else { setMessage(result.error ?? 'Failed.'); }
    });
  }

  return (
    <div className="card-static p-5">
      <h2 className="text-lg font-bold mb-3">Winner Verification</h2>

      {message && <div className="alert alert-success mb-3"><span>✓</span><span>{message}</span></div>}

      {/* Filter tabs */}
      <div className="flex gap-1 mb-4 overflow-x-auto">
        {STATUS_FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setStatusFilter(f.value)}
            className={`tab whitespace-nowrap ${statusFilter === f.value ? 'tab-active' : ''}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* List */}
      {verifications.length === 0 ? (
        <p className="text-sm text-[var(--color-text-secondary)] text-center py-6">
          No verifications matching &quot;{statusFilter}&quot;.
        </p>
      ) : (
        <div className="space-y-3">
          {verifications.map((v) => (
            <div key={v.id} className="p-3 rounded-lg bg-[var(--color-bg)] border border-[var(--color-border-subtle)]">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <p className="font-semibold text-sm">
                    {(v as any).profile?.display_name ?? (v as any).profile?.full_name ?? v.user_id.slice(0, 8) + '…'}
                  </p>
                  <p className="text-xs text-[var(--color-text-tertiary)]">
                    Submitted: {new Date(v.created_at).toLocaleDateString()}
                  </p>
                </div>
                <span className={`badge ${STATUS_BADGE[v.status]} !text-[10px]`}>
                  {v.status}
                </span>
              </div>

              <a href={v.image_url} target="_blank" rel="noopener noreferrer" className="text-xs text-[var(--color-primary)] hover:underline mb-2 inline-block">
                View Scorecard →
              </a>

              {v.status === 'rejected' && v.rejection_reason && (
                <p className="text-xs text-[var(--color-error)] mb-2">Reason: {v.rejection_reason}</p>
              )}

              <div className="flex gap-2 mt-2">
                {v.status === 'pending' && (
                  <>
                    <button onClick={() => handleApprove(v.id)} disabled={isPending} className="btn-primary !py-1 !px-3 !text-[10px]">
                      ✅ Approve
                    </button>
                    <button onClick={() => setRejectingId(v.id)} disabled={isPending} className="btn-secondary !py-1 !px-3 !text-[10px] !text-[var(--color-error)]">
                      ❌ Reject
                    </button>
                  </>
                )}
                {v.status === 'approved' && (
                  <button onClick={() => handleMarkPaid(v.id)} disabled={isPending} className="btn-primary !py-1 !px-3 !text-[10px]">
                    💰 Mark Paid
                  </button>
                )}
              </div>

              {rejectingId === v.id && (
                <div className="mt-2 flex gap-2 animate-fade-in">
                  <input
                    type="text" value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="Rejection reason" className="input flex-1 !text-xs"
                  />
                  <button onClick={() => handleReject(v.id)} disabled={isPending || !rejectionReason.trim()} className="btn-primary !py-1.5 !px-3 !text-[10px]">
                    Confirm
                  </button>
                  <button onClick={() => { setRejectingId(null); setRejectionReason(''); }} className="text-xs text-[var(--color-text-secondary)]">
                    Cancel
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
