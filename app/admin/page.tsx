// =============================================================================
// Admin Page — Redesigned with tab navigation (PRD §11)
// =============================================================================
// Tabs: Draws | Users | Charities | Winners | Analytics
// =============================================================================

import { requireAuthentication } from '@/lib/auth/guards';
import { redirect } from 'next/navigation';
import {
  fetchAllDraws,
  fetchPendingVerifications,
  fetchAllUsers,
  fetchAllCharities,
  fetchAnalytics,
} from './actions';
import DrawControl from './components/DrawControl';
import VerificationPanel from './components/VerificationPanel';
import UserManagement from './components/UserManagement';
import CharityManagement from './components/CharityManagement';
import Analytics from './components/Analytics';
import AdminTabs from './components/AdminTabs';

export default async function AdminPage() {
  const { userId, profile } = await requireAuthentication();
  
  // Manual admin check — redirect non-admins
  if (profile.role !== 'admin') {
    redirect('/dashboard');
  }

  // Parallel data fetching for all admin modules
  const [draws, pendingVerifications, users, charities, analytics] = await Promise.all([
    fetchAllDraws(),
    fetchPendingVerifications(),
    fetchAllUsers(),
    fetchAllCharities(),
    fetchAnalytics(),
  ]);

  return (
    <main className="max-w-6xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-8 animate-fade-in-up">
        <h1 className="text-3xl font-bold">Admin Panel</h1>
        <p className="text-[var(--color-text-secondary)]">
          Manage users, draws, charities, and platform analytics.
        </p>
      </div>

      {/* Tab-based layout (client component) */}
      <AdminTabs
        drawsContent={
          <div className="space-y-6 animate-fade-in">
            <DrawControl existingDraws={draws} />
          </div>
        }
        usersContent={
          <div className="animate-fade-in">
            <UserManagement initialUsers={users} />
          </div>
        }
        charitiesContent={
          <div className="animate-fade-in">
            <CharityManagement initialCharities={charities} />
          </div>
        }
        winnersContent={
          <div className="animate-fade-in">
            <VerificationPanel initialVerifications={pendingVerifications as any[]} />
          </div>
        }
        analyticsContent={
          <div className="animate-fade-in">
            <Analytics {...analytics} />
          </div>
        }
      />
    </main>
  );
}
