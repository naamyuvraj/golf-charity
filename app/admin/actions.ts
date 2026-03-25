// =============================================================================
// Admin Server Actions — Draw Control & Winner Verification
// =============================================================================

'use server';

import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/client';
import { executeDrawEngine, publishSimulatedDraw } from '@/lib/engine/draw';
import type {
  Draw,
  DrawResult,
  PrizePool,
  WinnerVerification,
  VerificationStatus,
} from '@/lib/types/database';

// ─────────────────────────────────────────────────────────────────────────────
// Draw Actions
// ─────────────────────────────────────────────────────────────────────────────

/** Run a draw simulation (preview only, not published to subscribers). */
export async function simulateDrawAction(formData: FormData) {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, error: 'Not authenticated' };

  const drawDate = formData.get('drawDate') as string;
  const drawType = formData.get('drawType') as 'random' | 'algorithmic';
  const totalPoolAmount = parseFloat(formData.get('totalPoolAmount') as string);
  const countryCode = (formData.get('countryCode') as string) || 'GB';

  const result = await executeDrawEngine({
    type: drawType,
    isSimulation: true,
    drawDate,
    countryCode,
    adminUserId: user.id,
    totalPoolAmount,
  });

  return result;
}

/** Publish a previously simulated draw (makes results visible to subscribers). */
export async function publishDrawAction(drawId: string) {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, error: 'Not authenticated' };

  return publishSimulatedDraw(drawId);
}

/** Run a live draw (simulates AND publishes in one step). */
export async function executeLiveDrawAction(formData: FormData) {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, error: 'Not authenticated' };

  const drawDate = formData.get('drawDate') as string;
  const drawType = formData.get('drawType') as 'random' | 'algorithmic';
  const totalPoolAmount = parseFloat(formData.get('totalPoolAmount') as string);
  const countryCode = (formData.get('countryCode') as string) || 'GB';

  const result = await executeDrawEngine({
    type: drawType,
    isSimulation: false,
    drawDate,
    countryCode,
    adminUserId: user.id,
    totalPoolAmount,
  });

  return result;
}

/** Fetch all draws with their current status. */
export async function fetchAllDraws(): Promise<Draw[]> {
  const adminClient = createAdminClient();

  const { data } = await adminClient
    .from('draws')
    .select('*')
    .order('draw_date', { ascending: false })
    .limit(24); // Last 2 years

  return (data ?? []) as Draw[];
}

/** Fetch prize pool details for a specific draw. */
export async function fetchDrawPrizePools(drawId: string): Promise<PrizePool[]> {
  const adminClient = createAdminClient();

  const { data } = await adminClient
    .from('prize_pools')
    .select('*')
    .eq('draw_id', drawId)
    .order('tier');

  return (data ?? []) as PrizePool[];
}

/** Fetch draw results (winners) for a specific draw. */
export async function fetchDrawResults(drawId: string): Promise<DrawResult[]> {
  const adminClient = createAdminClient();

  const { data } = await adminClient
    .from('draw_results')
    .select('*, profile:user_profiles(full_name, display_name)')
    .eq('draw_id', drawId)
    .gt('matched_count', 0)
    .order('matched_count', { ascending: false });

  return (data ?? []) as DrawResult[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Winner Verification Actions
// ─────────────────────────────────────────────────────────────────────────────

/** Fetch all pending verifications for admin review. */
export async function fetchPendingVerifications(): Promise<
  (WinnerVerification & { profile?: { full_name: string; display_name: string } })[]
> {
  const adminClient = createAdminClient();

  const { data } = await adminClient
    .from('winner_verifications')
    .select('*, profile:user_profiles(full_name, display_name)')
    .eq('status', 'pending')
    .order('created_at', { ascending: true }); // Oldest first (FIFO review)

  return (data ?? []) as any[];
}

/** Fetch all verifications with a given status filter. */
export async function fetchVerificationsByStatus(
  status?: VerificationStatus
): Promise<WinnerVerification[]> {
  const adminClient = createAdminClient();

  let q = adminClient
    .from('winner_verifications')
    .select('*, profile:user_profiles(full_name, display_name)')
    .order('created_at', { ascending: false });

  if (status) {
    q = q.eq('status', status);
  }

  const { data } = await q.limit(100);

  return (data ?? []) as WinnerVerification[];
}

/** Approve a winner's score verification. */
export async function approveVerificationAction(verificationId: string) {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, error: 'Not authenticated' };

  const adminClient = createAdminClient();

  const { error } = await adminClient
    .from('winner_verifications')
    .update({
      status: 'approved' as VerificationStatus,
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', verificationId);

  if (error) return { success: false, error: error.message };
  return { success: true };
}

/** Reject a winner's score verification with a reason. */
export async function rejectVerificationAction(
  verificationId: string,
  reason: string
) {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, error: 'Not authenticated' };

  const adminClient = createAdminClient();

  const { error } = await adminClient
    .from('winner_verifications')
    .update({
      status: 'rejected' as VerificationStatus,
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
      rejection_reason: reason,
    })
    .eq('id', verificationId);

  if (error) return { success: false, error: error.message };
  return { success: true };
}

/** Mark a verification as paid (prize disbursed). */
export async function markAsPaidAction(verificationId: string) {
  const adminClient = createAdminClient();

  const { error } = await adminClient
    .from('winner_verifications')
    .update({
      status: 'paid' as VerificationStatus,
      paid_at: new Date().toISOString(),
    })
    .eq('id', verificationId)
    .eq('status', 'approved'); // Can only pay approved claims

  if (error) return { success: false, error: error.message };
  return { success: true };
}

// ─────────────────────────────────────────────────────────────────────────────
// Charity CRUD Actions (PRD §11)
// ─────────────────────────────────────────────────────────────────────────────

/** Add a new charity. */
export async function addCharityAction(formData: FormData) {
  const adminClient = createAdminClient();

  const { data, error } = await adminClient
    .from('charities')
    .insert({
      name: formData.get('name') as string,
      description: (formData.get('description') as string) || null,
      category: (formData.get('category') as string) || null,
      website_url: (formData.get('websiteUrl') as string) || null,
      country_code: (formData.get('countryCode') as string) || 'GB',
      is_active: true,
    })
    .select()
    .single();

  if (error) return { success: false, error: error.message };
  return { success: true, charity: data };
}

/** Update a charity by ID. */
export async function updateCharityAction(charityId: string, formData: FormData) {
  const adminClient = createAdminClient();

  const { error } = await adminClient
    .from('charities')
    .update({
      name: formData.get('name') as string,
      description: (formData.get('description') as string) || null,
      category: (formData.get('category') as string) || null,
      website_url: (formData.get('websiteUrl') as string) || null,
      country_code: (formData.get('countryCode') as string) || 'GB',
    })
    .eq('id', charityId);

  if (error) return { success: false, error: error.message };
  return { success: true };
}

/** Delete (deactivate) a charity. */
export async function deleteCharityAction(charityId: string) {
  const adminClient = createAdminClient();

  const { error } = await adminClient
    .from('charities')
    .update({ is_active: false })
    .eq('id', charityId);

  if (error) return { success: false, error: error.message };
  return { success: true };
}

/** Fetch all charities for admin management. */
export async function fetchAllCharities() {
  const adminClient = createAdminClient();
  const { data } = await adminClient
    .from('charities')
    .select('*')
    .order('name');
  return data ?? [];
}

// ─────────────────────────────────────────────────────────────────────────────
// User Management Actions (PRD §11)
// ─────────────────────────────────────────────────────────────────────────────

/** Fetch all users with subscription status for admin view. */
export async function fetchAllUsers() {
  const adminClient = createAdminClient();

  const { data: profiles } = await adminClient
    .from('user_profiles')
    .select('*')
    .order('created_at', { ascending: false });

  // Enrich with subscription + score count
  const enriched = await Promise.all(
    (profiles ?? []).map(async (p: any) => {
      const { data: sub } = await adminClient
        .from('subscriptions')
        .select('status, plan, current_period_end')
        .eq('user_id', p.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      const { count: scoreCount } = await adminClient
        .from('scores')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', p.id);

      return { ...p, subscription: sub, score_count: scoreCount ?? 0 };
    })
  );

  return enriched;
}

// ─────────────────────────────────────────────────────────────────────────────
// Analytics Actions (PRD §11)
// ─────────────────────────────────────────────────────────────────────────────

/** Fetch platform-wide analytics data. */
export async function fetchAnalytics() {
  const adminClient = createAdminClient();

  const [
    { count: totalUsers },
    { count: activeSubscribers },
    { data: prizeData },
    { count: totalDraws },
    { data: charityData },
    { data: matchData },
  ] = await Promise.all([
    adminClient.from('user_profiles').select('id', { count: 'exact', head: true }),
    adminClient.from('subscriptions').select('id', { count: 'exact', head: true }).eq('status', 'active'),
    adminClient.from('prize_pools').select('amount'),
    adminClient.from('draws').select('id', { count: 'exact', head: true }).eq('status', 'published'),
    adminClient.from('user_charity_selections').select('donation_pct'),
    adminClient.from('draw_results').select('matched_count'),
  ]);

  const totalPrizePool = (prizeData ?? []).reduce((sum: number, p: any) => sum + (p.amount || 0), 0);
  const totalCharityContributions = (charityData ?? []).reduce((sum: number, c: any) => sum + ((c.donation_pct / 100) * 9.99), 0);
  const avgMatchRate = (matchData ?? []).length > 0
    ? ((matchData ?? []).filter((m: any) => m.matched_count >= 3).length / (matchData ?? []).length) * 100
    : 0;

  return {
    totalUsers: totalUsers ?? 0,
    activeSubscribers: activeSubscribers ?? 0,
    totalPrizePool,
    totalCharityContributions,
    totalDraws: totalDraws ?? 0,
    avgMatchRate,
  };
}

