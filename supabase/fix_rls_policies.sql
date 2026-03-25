-- =============================================================================
-- Fix RLS Policies — Allow authenticated users (not just active subscribers)
-- =============================================================================
-- Problem: user_charity_selections and scores tables require is_active_subscriber()
-- in their RLS policies. This blocks new users who haven't subscribed yet from 
-- selecting a charity or adding scores.
--
-- Fix: Allow all authenticated users to manage their own charity selections and scores.
-- The subscription check is handled at the application layer (middleware/guards).
-- =============================================================================

-- ─── Fix user_charity_selections RLS ─────────────────────────────────────────

-- Drop the old restrictive policy
DROP POLICY IF EXISTS "Subscribers manage own charity selections" ON user_charity_selections;

-- Create new policy: any authenticated user can manage their own charity selections
CREATE POLICY "Users manage own charity selections"
  ON user_charity_selections FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ─── Fix scores RLS ──────────────────────────────────────────────────────────

-- Drop the old restrictive policy
DROP POLICY IF EXISTS "Active subscribers manage own scores" ON scores;

-- Create new policy: any authenticated user can manage their own scores
CREATE POLICY "Users manage own scores"
  ON scores FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ─── Fix draw_results RLS (allow viewing without active subscription) ────────

-- Drop the old policy that doesn't have a subscription check but let's
-- make sure it exists properly
DROP POLICY IF EXISTS "Subscribers view own results" ON draw_results;

CREATE POLICY "Users view own results"
  ON draw_results FOR SELECT
  USING (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM draws
      WHERE draws.id = draw_results.draw_id
        AND draws.status = 'published'
    )
  );

-- ─── Fix winner_verifications INSERT RLS ─────────────────────────────────────

DROP POLICY IF EXISTS "Users can upload own verification" ON winner_verifications;

CREATE POLICY "Users can upload own verification"
  ON winner_verifications FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- =============================================================================
-- Run this SQL in Supabase Dashboard → SQL Editor
-- =============================================================================
