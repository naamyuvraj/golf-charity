// =============================================================================
// UserManagement — Admin module for PRD §11
// =============================================================================

'use client';

import { useState, useTransition } from 'react';

interface UserProfile {
  id: string;
  full_name: string | null;
  display_name: string | null;
  role: string;
  country_code: string;
  default_charity_pct: number;
  created_at: string;
  subscription?: {
    status: string;
    plan: string;
    current_period_end: string | null;
  } | null;
  score_count?: number;
}

interface UserManagementProps {
  initialUsers: UserProfile[];
}

export default function UserManagement({ initialUsers }: UserManagementProps) {
  const [users] = useState<UserProfile[]>(initialUsers);
  const [search, setSearch] = useState('');
  const [isPending, startTransition] = useTransition();

  const filtered = users.filter((u) =>
    !search ||
    u.full_name?.toLowerCase().includes(search.toLowerCase()) ||
    u.display_name?.toLowerCase().includes(search.toLowerCase()) ||
    u.id.includes(search)
  );

  const ROLE_BADGE: Record<string, string> = {
    admin: 'badge-error',
    subscriber: 'badge-success',
    public: 'badge-info',
  };

  const SUB_BADGE: Record<string, string> = {
    active: 'badge-success',
    canceled: 'badge-error',
    past_due: 'badge-warning',
  };

  return (
    <div className="card-static p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold">User Management</h2>
        <span className="text-sm text-[var(--color-text-secondary)]">
          {users.length} users
        </span>
      </div>

      {/* Search */}
      <input
        type="text"
        placeholder="Search by name or ID…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="input mb-4"
      />

      {/* User table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--color-border)]">
              <th className="text-left py-2 font-medium text-[var(--color-text-secondary)]">User</th>
              <th className="text-left py-2 font-medium text-[var(--color-text-secondary)]">Role</th>
              <th className="text-left py-2 font-medium text-[var(--color-text-secondary)]">Subscription</th>
              <th className="text-left py-2 font-medium text-[var(--color-text-secondary)]">Scores</th>
              <th className="text-left py-2 font-medium text-[var(--color-text-secondary)]">Charity %</th>
              <th className="text-left py-2 font-medium text-[var(--color-text-secondary)]">Joined</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((user) => (
              <tr key={user.id} className="border-b border-[var(--color-border-subtle)] hover:bg-[var(--color-bg)]">
                <td className="py-2.5">
                  <div className="font-medium">{user.full_name || user.display_name || 'Unknown'}</div>
                  <div className="text-xs text-[var(--color-text-tertiary)] font-mono">
                    {user.id.slice(0, 8)}…
                  </div>
                </td>
                <td className="py-2.5">
                  <span className={`badge ${ROLE_BADGE[user.role] ?? 'badge-info'} !text-[10px]`}>
                    {user.role}
                  </span>
                </td>
                <td className="py-2.5">
                  {user.subscription ? (
                    <div>
                      <span className={`badge ${SUB_BADGE[user.subscription.status] ?? 'badge-warning'} !text-[10px]`}>
                        {user.subscription.status}
                      </span>
                      <span className="text-xs text-[var(--color-text-tertiary)] ml-1 capitalize">
                        {user.subscription.plan}
                      </span>
                    </div>
                  ) : (
                    <span className="text-xs text-[var(--color-text-tertiary)]">None</span>
                  )}
                </td>
                <td className="py-2.5 font-mono">{user.score_count ?? 0}</td>
                <td className="py-2.5 font-mono">{user.default_charity_pct}%</td>
                <td className="py-2.5 text-xs text-[var(--color-text-secondary)]">
                  {new Date(user.created_at).toLocaleDateString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {filtered.length === 0 && (
        <p className="text-center py-6 text-sm text-[var(--color-text-secondary)]">No users found.</p>
      )}
    </div>
  );
}
