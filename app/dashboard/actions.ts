// =============================================================================
// Dashboard Server Actions — Data Fetching & Mutations for User Dashboard
// =============================================================================
// All functions here are Server Actions ('use server') that the dashboard
// components call for data fetching and mutations.
// =============================================================================

'use server';

import { createSupabaseServerClient } from '@/lib/supabase/server';
import { updateUserScores, getUserScores, deleteUserScore } from '@/lib/engine/scores';
import type {
  Score,
  Subscription,
  UserCharitySelection,
  DrawResult,
  Charity,
  WinnerVerification,
} from '@/lib/types/database';

// ─────────────────────────────────────────────────────────────────────────────
// Score Actions
// ─────────────────────────────────────────────────────────────────────────────

/** Adds a new Stableford score (FIFO-enforced). */
export async function addScoreAction(formData: FormData) {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, error: 'Not authenticated' };

  const score = parseInt(formData.get('score') as string, 10);
  const playedAt = formData.get('playedAt') as string;

  const result = await updateUserScores(
    { userId: user.id, score, playedAt },
    // No accessToken — using admin client internally for FIFO ops
  );

  return result;
}

/** Deletes a specific score. */
export async function deleteScoreAction(scoreId: string) {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, error: 'Not authenticated' };

  return deleteUserScore(user.id, scoreId);
}

/** Fetches the current user's scores. */
export async function fetchUserScores(): Promise<Score[]> {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  return getUserScores(user.id);
}

// ─────────────────────────────────────────────────────────────────────────────
// Subscription Actions
// ─────────────────────────────────────────────────────────────────────────────

/** Fetches the user's current subscription details. */
export async function fetchSubscription(): Promise<Subscription | null> {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  return data as Subscription | null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Charity Actions
// ─────────────────────────────────────────────────────────────────────────────

/** Fetches user's charity selection with charity name. */
export async function fetchUserCharity(): Promise<
  (UserCharitySelection & { charity: Pick<Charity, 'name' | 'category'> }) | null
> {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from('user_charity_selections')
    .select('*, charity:charities(name, category)')
    .eq('user_id', user.id)
    .eq('is_primary', true)
    .maybeSingle();

  return data as any;
}

/** Updates the user's charity donation percentage. */
export async function updateCharityPercentage(formData: FormData) {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, error: 'Not authenticated' };

  const selectionId = formData.get('selectionId') as string;
  const donationPct = parseFloat(formData.get('donationPct') as string);

  if (donationPct < 10 || donationPct > 100) {
    return { success: false, error: 'Donation % must be between 10 and 100' };
  }

  const { error } = await supabase
    .from('user_charity_selections')
    .update({ donation_pct: donationPct })
    .eq('id', selectionId)
    .eq('user_id', user.id);

  if (error) return { success: false, error: error.message };

  // Also update the default on the profile
  await supabase
    .from('user_profiles')
    .update({ default_charity_pct: donationPct })
    .eq('id', user.id);

  return { success: true };
}

// ─────────────────────────────────────────────────────────────────────────────
// Winnings Actions
// ─────────────────────────────────────────────────────────────────────────────

/** Fetches the user's draw results (published draws only). */
export async function fetchUserDrawResults(): Promise<DrawResult[]> {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data } = await supabase
    .from('draw_results')
    .select('*, draw:draws(draw_date, status)')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  // Filter to only published draws (RLS should handle this, but double-check)
  const results = (data ?? []).filter(
    (r: any) => r.draw?.status === 'published'
  );

  return results as DrawResult[];
}

/** Fetches verification status for a specific draw result. */
export async function fetchVerificationStatus(
  drawResultId: string
): Promise<WinnerVerification | null> {
  const supabase = await createSupabaseServerClient();

  const { data } = await supabase
    .from('winner_verifications')
    .select('*')
    .eq('draw_result_id', drawResultId)
    .maybeSingle();

  return data as WinnerVerification | null;
}

/** Uploads scorecard proof image for a winning result. */
export async function uploadScoreProof(formData: FormData) {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, error: 'Not authenticated' };

  const drawResultId = formData.get('drawResultId') as string;
  const file = formData.get('proofImage') as File;

  if (!file || file.size === 0) {
    return { success: false, error: 'No image file provided' };
  }

  // Upload to Supabase Storage: scorecard-proofs/{userId}/{timestamp}_{filename}
  const filePath = `${user.id}/${Date.now()}_${file.name}`;
  const { error: uploadError } = await supabase.storage
    .from('scorecard-proofs')
    .upload(filePath, file);

  if (uploadError) {
    return { success: false, error: `Upload failed: ${uploadError.message}` };
  }

  // Get public URL
  const { data: urlData } = supabase.storage
    .from('scorecard-proofs')
    .getPublicUrl(filePath);

  // Create verification record
  const { error: insertError } = await supabase
    .from('winner_verifications')
    .insert({
      draw_result_id: drawResultId,
      user_id: user.id,
      image_url: urlData.publicUrl,
      status: 'pending',
    });

  if (insertError) {
    return { success: false, error: `Verification record failed: ${insertError.message}` };
  }

  return { success: true, imageUrl: urlData.publicUrl };
}

// ─────────────────────────────────────────────────────────────────────────────
// Participation Data (PRD §10)
// ─────────────────────────────────────────────────────────────────────────────

/** Fetches participation summary: draws entered, total draws, next draw, total winnings. */
export async function fetchParticipationData() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { drawsEntered: 0, totalDraws: 0, nextDrawDate: null, totalWinnings: 0 };

  // Draws the user participated in (published results)
  const { data: results } = await supabase
    .from('draw_results')
    .select('id, prize_amount, draw:draws(draw_date, status)')
    .eq('user_id', user.id);

  const publishedResults = (results ?? []).filter((r: any) => r.draw?.status === 'published');
  const totalWinnings = publishedResults.reduce((sum: number, r: any) => sum + (r.prize_amount || 0), 0);

  // Total published draws
  const { count: totalDraws } = await supabase
    .from('draws')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'published');

  // Next upcoming draw (scheduled)
  const { data: nextDraw } = await supabase
    .from('draws')
    .select('draw_date')
    .eq('status', 'scheduled')
    .order('draw_date', { ascending: true })
    .limit(1)
    .maybeSingle();

  return {
    drawsEntered: publishedResults.length,
    totalDraws: totalDraws ?? 0,
    nextDrawDate: nextDraw?.draw_date ?? null,
    totalWinnings,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Charity Directory (search/filter)
// ─────────────────────────────────────────────────────────────────────────────

/** Searches charities by name/category with optional country filter. */
export async function searchCharities(
  query?: string,
  category?: string,
  countryCode?: string
): Promise<Charity[]> {
  const supabase = await createSupabaseServerClient();

  let queryBuilder = supabase
    .from('charities')
    .select('*')
    .eq('is_active', true)
    .order('name');

  if (query && query.trim().length > 0) {
    // Use full-text search
    queryBuilder = queryBuilder.textSearch('search_vector', query, {
      type: 'websearch',
    });
  }

  if (category) {
    queryBuilder = queryBuilder.eq('category', category);
  }

  if (countryCode) {
    queryBuilder = queryBuilder.eq('country_code', countryCode);
  }

  const { data } = await queryBuilder.limit(50);

  return (data ?? []) as Charity[];
}
