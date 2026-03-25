// =============================================================================
// AdminTabs — Client component for tab-based admin navigation
// =============================================================================

'use client';

import { useState, type ReactNode } from 'react';

interface AdminTabsProps {
  drawsContent: ReactNode;
  usersContent: ReactNode;
  charitiesContent: ReactNode;
  winnersContent: ReactNode;
  analyticsContent: ReactNode;
}

const TABS = [
  { id: 'analytics', label: 'ANALYTICS' },
  { id: 'draws', label: 'DRAWS' },
  { id: 'users', label: 'USERS' },
  { id: 'charities', label: 'CHARITIES' },
  { id: 'winners', label: 'WINNERS' },
];

export default function AdminTabs({
  drawsContent,
  usersContent,
  charitiesContent,
  winnersContent,
  analyticsContent,
}: AdminTabsProps) {
  const [activeTab, setActiveTab] = useState('analytics');

  const contentMap: Record<string, ReactNode> = {
    analytics: analyticsContent,
    draws: drawsContent,
    users: usersContent,
    charities: charitiesContent,
    winners: winnersContent,
  };

  return (
    <div>
      {/* Tab bar */}
      <div className="flex gap-1 border-b border-[var(--color-border)] mb-6 overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={`tab whitespace-nowrap ${activeTab === t.id ? 'tab-active' : ''}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Active content */}
      <div>{contentMap[activeTab]}</div>
    </div>
  );
}
