-- =============================================================================
-- Golf Charity Subscription Platform — Complete PostgreSQL Schema
-- =============================================================================
-- Tech: Supabase (PostgreSQL 15+), Supabase Auth
-- Convention: snake_case, UUIDs as PKs, timestamptz for all timestamps
-- =============================================================================

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. CUSTOM ENUM TYPES
-- ─────────────────────────────────────────────────────────────────────────────

-- Roles: public browsing is unauthenticated; these are for authed users only.
CREATE TYPE user_role AS ENUM ('subscriber', 'admin');

-- Stripe-synced subscription lifecycle states.
CREATE TYPE subscription_status AS ENUM (
  'trialing',   -- optional trial period
  'active',     -- payment confirmed, full access
  'past_due',   -- payment failed, grace period
  'canceled',   -- user or system canceled
  'incomplete', -- initial payment not yet confirmed
  'paused'      -- future use: admin-paused account
);

-- Billing cadence — matches Stripe price intervals.
CREATE TYPE subscription_plan AS ENUM ('monthly', 'yearly');

-- Draw lifecycle controlled by admin.
CREATE TYPE draw_status AS ENUM (
  'pending',    -- draw created, not yet run
  'simulated',  -- admin ran simulation / pre-analysis
  'published'   -- results finalized and visible to subscribers
);

-- How the winning numbers were generated.
CREATE TYPE draw_type AS ENUM (
  'random',       -- pure RNG
  'algorithmic'   -- weighted by most/least frequent user scores
);

-- Prize tier names mapped to allocation percentages in app logic.
CREATE TYPE match_tier AS ENUM (
  'five_match',   -- 40% of pool
  'four_match',   -- 35% of pool
  'three_match'   -- 25% of pool
);

-- Winner claim lifecycle.
CREATE TYPE verification_status AS ENUM (
  'pending',   -- proof uploaded, awaiting admin review
  'approved',  -- admin approved the scorecard proof
  'rejected',  -- admin rejected (invalid proof)
  'paid'       -- prize disbursed
);


-- ─────────────────────────────────────────────────────────────────────────────
-- 2. TABLES
-- ─────────────────────────────────────────────────────────────────────────────

-- ---------------------------------------------------------------------------
-- 2.1  teams — Organisation / corporate account scaffolding (scalability)
-- ---------------------------------------------------------------------------
CREATE TABLE teams (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  country_code  CHAR(2) NOT NULL DEFAULT 'GB',  -- ISO 3166-1 alpha-2
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE teams IS 'Organisation/corporate accounts for multi-team expansion.';


-- ---------------------------------------------------------------------------
-- 2.2  user_profiles — Extends auth.users with app-specific data
-- ---------------------------------------------------------------------------
CREATE TABLE user_profiles (
  -- PK references Supabase Auth; row created via trigger or on first login.
  id                UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,

  role              user_role NOT NULL DEFAULT 'subscriber',
  full_name         TEXT,
  display_name      TEXT,
  avatar_url        TEXT,

  -- Scalability: multi-country + team/org support
  country_code      CHAR(2) NOT NULL DEFAULT 'GB',
  team_id           UUID REFERENCES teams(id) ON DELETE SET NULL,

  -- Charity preferences (denormalized default %)
  default_charity_pct  NUMERIC(5,2) NOT NULL DEFAULT 10.00
    CONSTRAINT chk_charity_pct CHECK (default_charity_pct >= 10.00 AND default_charity_pct <= 100.00),

  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE user_profiles IS 'Application-level profile extending Supabase auth.users.';
COMMENT ON COLUMN user_profiles.default_charity_pct IS 'Min 10%. User can increase at will.';


-- ---------------------------------------------------------------------------
-- 2.3  subscriptions — Stripe subscription mirror
-- ---------------------------------------------------------------------------
CREATE TABLE subscriptions (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,

  -- Stripe IDs for webhook reconciliation
  stripe_customer_id    TEXT NOT NULL,
  stripe_subscription_id TEXT NOT NULL UNIQUE,

  status                subscription_status NOT NULL DEFAULT 'incomplete',
  plan                  subscription_plan NOT NULL DEFAULT 'monthly',

  -- Billing period boundaries (from Stripe)
  current_period_start  TIMESTAMPTZ,
  current_period_end    TIMESTAMPTZ,

  -- Cancellation tracking
  cancel_at_period_end  BOOLEAN NOT NULL DEFAULT FALSE,
  canceled_at           TIMESTAMPTZ,

  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX idx_subscriptions_stripe_sub_id ON subscriptions(stripe_subscription_id);

COMMENT ON TABLE subscriptions IS 'Mirrors Stripe subscription state. Updated via webhooks.';


-- ---------------------------------------------------------------------------
-- 2.4  charities — Directory of available charities
-- ---------------------------------------------------------------------------
CREATE TABLE charities (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  description   TEXT,
  category      TEXT,                         -- e.g. 'health', 'education', 'environment'
  website_url   TEXT,
  logo_url      TEXT,
  country_code  CHAR(2) NOT NULL DEFAULT 'GB',
  is_active     BOOLEAN NOT NULL DEFAULT TRUE, -- admin can soft-delete

  -- Full-text search support
  search_vector TSVECTOR GENERATED ALWAYS AS (
    to_tsvector('english', coalesce(name, '') || ' ' || coalesce(description, '') || ' ' || coalesce(category, ''))
  ) STORED,

  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_charities_search ON charities USING GIN(search_vector);
CREATE INDEX idx_charities_country ON charities(country_code);
CREATE INDEX idx_charities_category ON charities(category);

COMMENT ON TABLE charities IS 'Charity directory. Searchable by name, description, category.';


-- ---------------------------------------------------------------------------
-- 2.5  user_charity_selections — User → Charity link with donation %
-- ---------------------------------------------------------------------------
CREATE TABLE user_charity_selections (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  charity_id    UUID NOT NULL REFERENCES charities(id) ON DELETE CASCADE,

  donation_pct  NUMERIC(5,2) NOT NULL DEFAULT 10.00
    CONSTRAINT chk_donation_pct CHECK (donation_pct >= 10.00 AND donation_pct <= 100.00),

  is_primary    BOOLEAN NOT NULL DEFAULT TRUE,  -- primary charity chosen at signup

  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),

  UNIQUE(user_id, charity_id)
);

CREATE INDEX idx_user_charity_user ON user_charity_selections(user_id);

COMMENT ON TABLE user_charity_selections IS 'Maps users to their chosen charities with custom donation %.';


-- ---------------------------------------------------------------------------
-- 2.6  scores — Stableford scores (FIFO capped at 5 per user)
-- ---------------------------------------------------------------------------
CREATE TABLE scores (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,

  score       INTEGER NOT NULL
    CONSTRAINT chk_score_range CHECK (score >= 1 AND score <= 45),

  played_at   DATE NOT NULL,           -- date the round was played
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_scores_user_id ON scores(user_id);
CREATE INDEX idx_scores_user_created ON scores(user_id, created_at);

COMMENT ON TABLE scores IS 'Stableford scores 1-45. Trigger enforces max 5 per user (FIFO).';


-- ---------------------------------------------------------------------------
-- 2.7  draws — Monthly draw header
-- ---------------------------------------------------------------------------
CREATE TABLE draws (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  draw_date     DATE NOT NULL UNIQUE,        -- one draw per month (first of month)
  country_code  CHAR(2) NOT NULL DEFAULT 'GB',

  status        draw_status NOT NULL DEFAULT 'pending',
  draw_type     draw_type,                   -- set when draw is executed

  -- Snapshot of active subscriber count at draw time
  eligible_subscriber_count INTEGER NOT NULL DEFAULT 0,

  -- Total prize pool for this draw (sum of subscription revenue allocation)
  total_pool_amount  NUMERIC(12,2) NOT NULL DEFAULT 0.00,

  executed_at   TIMESTAMPTZ,                 -- when admin ran the draw
  published_at  TIMESTAMPTZ,                 -- when results went live

  created_by    UUID REFERENCES user_profiles(id),  -- admin who triggered it

  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_draws_status ON draws(status);
CREATE INDEX idx_draws_country ON draws(country_code);

COMMENT ON TABLE draws IS 'Monthly draw header. One per month per country.';


-- ---------------------------------------------------------------------------
-- 2.8  draw_winning_numbers — The 5 numbers selected for a draw
-- ---------------------------------------------------------------------------
CREATE TABLE draw_winning_numbers (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  draw_id     UUID NOT NULL REFERENCES draws(id) ON DELETE CASCADE,

  position    INTEGER NOT NULL
    CONSTRAINT chk_position CHECK (position >= 1 AND position <= 5),

  number      INTEGER NOT NULL
    CONSTRAINT chk_number_range CHECK (number >= 1 AND number <= 45),

  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),

  UNIQUE(draw_id, position)
);

CREATE INDEX idx_dwn_draw ON draw_winning_numbers(draw_id);

COMMENT ON TABLE draw_winning_numbers IS '5 winning numbers per draw. Stored separately for easy match queries.';


-- ---------------------------------------------------------------------------
-- 2.9  prize_pools — Tier allocations per draw + rollover tracking
-- ---------------------------------------------------------------------------
CREATE TABLE prize_pools (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  draw_id           UUID NOT NULL REFERENCES draws(id) ON DELETE CASCADE,

  tier              match_tier NOT NULL,

  -- Allocation for this tier (calculated as % of total_pool_amount)
  base_amount       NUMERIC(12,2) NOT NULL DEFAULT 0.00,

  -- Only 5-match tier can have rollover from previous unclaimed draws
  rollover_amount   NUMERIC(12,2) NOT NULL DEFAULT 0.00,

  -- Final pool = base_amount + rollover_amount
  total_amount      NUMERIC(12,2) GENERATED ALWAYS AS (base_amount + rollover_amount) STORED,

  -- Number of winners sharing this tier
  winner_count      INTEGER NOT NULL DEFAULT 0,

  -- Per-winner share (set after draw execution)
  per_winner_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,

  -- Was this tier claimed? (important for 5-match rollover logic)
  is_claimed        BOOLEAN NOT NULL DEFAULT FALSE,

  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),

  UNIQUE(draw_id, tier)
);

CREATE INDEX idx_prize_pools_draw ON prize_pools(draw_id);

COMMENT ON TABLE prize_pools IS 'Per-tier prize allocation. 5-match rolls over if unclaimed.';
COMMENT ON COLUMN prize_pools.rollover_amount IS 'Accumulated rollover from prior unclaimed 5-match tiers. Always 0 for 3/4-match.';


-- ---------------------------------------------------------------------------
-- 2.10  draw_results — Per-user match results
-- ---------------------------------------------------------------------------
CREATE TABLE draw_results (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  draw_id         UUID NOT NULL REFERENCES draws(id) ON DELETE CASCADE,
  user_id         UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,

  matched_count   INTEGER NOT NULL DEFAULT 0
    CONSTRAINT chk_matched CHECK (matched_count >= 0 AND matched_count <= 5),

  -- Tier only populated for 3+ matches
  tier            match_tier,

  -- Prize amount awarded (after splitting)
  prize_amount    NUMERIC(12,2) NOT NULL DEFAULT 0.00,

  -- Which of the user's 5 scores matched (JSONB array of score values)
  matched_scores  JSONB,

  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),

  UNIQUE(draw_id, user_id)
);

CREATE INDEX idx_draw_results_draw ON draw_results(draw_id);
CREATE INDEX idx_draw_results_user ON draw_results(user_id);
CREATE INDEX idx_draw_results_tier ON draw_results(tier) WHERE tier IS NOT NULL;

COMMENT ON TABLE draw_results IS 'Per-user match outcome for each draw.';


-- ---------------------------------------------------------------------------
-- 2.11  winner_verifications — Scorecard proof upload & admin review
-- ---------------------------------------------------------------------------
CREATE TABLE winner_verifications (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  draw_result_id  UUID NOT NULL REFERENCES draw_results(id) ON DELETE CASCADE UNIQUE,
  user_id         UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,

  -- Supabase Storage path to uploaded scorecard image
  image_url       TEXT NOT NULL,

  status          verification_status NOT NULL DEFAULT 'pending',

  -- Admin review tracking
  reviewed_by     UUID REFERENCES user_profiles(id),
  reviewed_at     TIMESTAMPTZ,
  rejection_reason TEXT,

  -- Payment tracking
  paid_at         TIMESTAMPTZ,

  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_verifications_status ON winner_verifications(status);
CREATE INDEX idx_verifications_user ON winner_verifications(user_id);

COMMENT ON TABLE winner_verifications IS 'Score proof uploads. Lifecycle: pending → approved/rejected → paid.';


-- ---------------------------------------------------------------------------
-- 2.12  donations — Independent one-off donations (not subscription-tied)
-- ---------------------------------------------------------------------------
CREATE TABLE donations (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  charity_id          UUID NOT NULL REFERENCES charities(id) ON DELETE CASCADE,

  amount              NUMERIC(10,2) NOT NULL
    CONSTRAINT chk_donation_amount CHECK (amount > 0),

  currency            CHAR(3) NOT NULL DEFAULT 'GBP',

  -- Stripe payment reference
  stripe_payment_id   TEXT,

  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_donations_user ON donations(user_id);
CREATE INDEX idx_donations_charity ON donations(charity_id);

COMMENT ON TABLE donations IS 'One-off donations independent of subscription fees.';


-- ─────────────────────────────────────────────────────────────────────────────
-- 3. TRIGGERS
-- ─────────────────────────────────────────────────────────────────────────────

-- ---------------------------------------------------------------------------
-- 3.1  FIFO Score Enforcement — Delete oldest score when user exceeds 5
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION enforce_score_fifo_limit()
RETURNS TRIGGER AS $$
BEGIN
  -- After inserting a new score, check if the user now has more than 5.
  -- If so, delete the oldest score(s) to maintain the 5-score cap.
  DELETE FROM scores
  WHERE id IN (
    SELECT id FROM scores
    WHERE user_id = NEW.user_id
    ORDER BY created_at DESC
    OFFSET 5        -- keep only the 5 most recent
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_scores_fifo
  AFTER INSERT ON scores
  FOR EACH ROW
  EXECUTE FUNCTION enforce_score_fifo_limit();

COMMENT ON FUNCTION enforce_score_fifo_limit() IS 'FIFO: retains only the 5 most recent scores per user.';


-- ---------------------------------------------------------------------------
-- 3.2  Auto-update updated_at timestamps
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply to all tables with updated_at
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOR tbl IN
    SELECT unnest(ARRAY[
      'teams', 'user_profiles', 'subscriptions', 'charities',
      'user_charity_selections', 'draws', 'prize_pools',
      'winner_verifications'
    ])
  LOOP
    EXECUTE format(
      'CREATE TRIGGER trg_%s_updated_at
         BEFORE UPDATE ON %I
         FOR EACH ROW
         EXECUTE FUNCTION update_updated_at_column()',
      tbl, tbl
    );
  END LOOP;
END;
$$;


-- ---------------------------------------------------------------------------
-- 3.3  Auto-create user_profile on Supabase Auth signup
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO user_profiles (id, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data ->> 'full_name',
    NEW.raw_user_meta_data ->> 'avatar_url'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();


-- ─────────────────────────────────────────────────────────────────────────────
-- 4. HELPER FUNCTIONS (used in RLS policies)
-- ─────────────────────────────────────────────────────────────────────────────

-- Returns the role of the currently authenticated user.
CREATE OR REPLACE FUNCTION get_user_role()
RETURNS user_role AS $$
  SELECT role FROM user_profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Returns TRUE if the current user has an active subscription.
CREATE OR REPLACE FUNCTION is_active_subscriber()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM subscriptions
    WHERE user_id = auth.uid()
      AND status = 'active'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Returns TRUE if the current user is an admin.
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM user_profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;


-- ─────────────────────────────────────────────────────────────────────────────
-- 5. ROW-LEVEL SECURITY POLICIES
-- ─────────────────────────────────────────────────────────────────────────────

-- Enable RLS on all tables
ALTER TABLE teams                   ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles           ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions           ENABLE ROW LEVEL SECURITY;
ALTER TABLE charities               ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_charity_selections ENABLE ROW LEVEL SECURITY;
ALTER TABLE scores                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE draws                   ENABLE ROW LEVEL SECURITY;
ALTER TABLE draw_winning_numbers    ENABLE ROW LEVEL SECURITY;
ALTER TABLE draw_results            ENABLE ROW LEVEL SECURITY;
ALTER TABLE prize_pools             ENABLE ROW LEVEL SECURITY;
ALTER TABLE winner_verifications    ENABLE ROW LEVEL SECURITY;
ALTER TABLE donations               ENABLE ROW LEVEL SECURITY;


-- ========================== user_profiles ==================================

-- Subscribers can read their own profile.
CREATE POLICY "Users can view own profile"
  ON user_profiles FOR SELECT
  USING (auth.uid() = id);

-- Subscribers can update their own profile (but not role).
CREATE POLICY "Users can update own profile"
  ON user_profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id AND role = (SELECT role FROM user_profiles WHERE id = auth.uid()));

-- Admins have full access.
CREATE POLICY "Admins full access to profiles"
  ON user_profiles FOR ALL
  USING (is_admin());


-- ========================== subscriptions ==================================

-- Users can read their own subscription.
CREATE POLICY "Users can view own subscription"
  ON subscriptions FOR SELECT
  USING (auth.uid() = user_id);

-- Admins have full access.
CREATE POLICY "Admins full access to subscriptions"
  ON subscriptions FOR ALL
  USING (is_admin());


-- ========================== charities ======================================

-- Anyone authenticated can browse the charity directory.
CREATE POLICY "Anyone can view active charities"
  ON charities FOR SELECT
  USING (is_active = TRUE);

-- Admins have full CRUD.
CREATE POLICY "Admins full access to charities"
  ON charities FOR ALL
  USING (is_admin());


-- ========================== user_charity_selections ========================

-- Active subscribers can manage their own charity selections.
CREATE POLICY "Subscribers manage own charity selections"
  ON user_charity_selections FOR ALL
  USING (auth.uid() = user_id AND is_active_subscriber());

-- Admins have full access.
CREATE POLICY "Admins full access to charity selections"
  ON user_charity_selections FOR ALL
  USING (is_admin());


-- ========================== scores =========================================

-- Active subscribers can insert, read, update, delete their own scores.
CREATE POLICY "Active subscribers manage own scores"
  ON scores FOR ALL
  USING (auth.uid() = user_id AND is_active_subscriber());

-- Admins have full access (for auditing / support).
CREATE POLICY "Admins full access to scores"
  ON scores FOR ALL
  USING (is_admin());


-- ========================== draws ==========================================

-- Published draws are visible to all authenticated users.
CREATE POLICY "Anyone can view published draws"
  ON draws FOR SELECT
  USING (status = 'published');

-- Admins have full access (create, simulate, publish).
CREATE POLICY "Admins full access to draws"
  ON draws FOR ALL
  USING (is_admin());


-- ========================== draw_winning_numbers ===========================

-- Visible only for published draws.
CREATE POLICY "Anyone can view published draw numbers"
  ON draw_winning_numbers FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM draws
      WHERE draws.id = draw_winning_numbers.draw_id
        AND draws.status = 'published'
    )
  );

-- Admins have full access.
CREATE POLICY "Admins full access to draw numbers"
  ON draw_winning_numbers FOR ALL
  USING (is_admin());


-- ========================== draw_results ===================================

-- Active subscribers can view their own results from published draws.
CREATE POLICY "Subscribers view own results"
  ON draw_results FOR SELECT
  USING (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM draws
      WHERE draws.id = draw_results.draw_id
        AND draws.status = 'published'
    )
  );

-- Admins have full access.
CREATE POLICY "Admins full access to draw results"
  ON draw_results FOR ALL
  USING (is_admin());


-- ========================== prize_pools ====================================

-- Visible for published draws.
CREATE POLICY "Anyone can view published prize pools"
  ON prize_pools FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM draws
      WHERE draws.id = prize_pools.draw_id
        AND draws.status = 'published'
    )
  );

-- Admins have full access.
CREATE POLICY "Admins full access to prize pools"
  ON prize_pools FOR ALL
  USING (is_admin());


-- ========================== winner_verifications ===========================

-- Users can insert their own verification (upload proof).
CREATE POLICY "Users can upload own verification"
  ON winner_verifications FOR INSERT
  WITH CHECK (auth.uid() = user_id AND is_active_subscriber());

-- Users can view their own verifications.
CREATE POLICY "Users can view own verifications"
  ON winner_verifications FOR SELECT
  USING (auth.uid() = user_id);

-- Admins have full access (review, approve, reject, mark as paid).
CREATE POLICY "Admins full access to verifications"
  ON winner_verifications FOR ALL
  USING (is_admin());


-- ========================== donations ======================================

-- Active subscribers can create donations.
CREATE POLICY "Subscribers can create donations"
  ON donations FOR INSERT
  WITH CHECK (auth.uid() = user_id AND is_active_subscriber());

-- Users can view their own donation history.
CREATE POLICY "Users can view own donations"
  ON donations FOR SELECT
  USING (auth.uid() = user_id);

-- Admins have full access.
CREATE POLICY "Admins full access to donations"
  ON donations FOR ALL
  USING (is_admin());


-- ========================== teams ==========================================

-- Team members can view their own team.
CREATE POLICY "Members can view own team"
  ON teams FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.team_id = teams.id
        AND user_profiles.id = auth.uid()
    )
  );

-- Admins have full access.
CREATE POLICY "Admins full access to teams"
  ON teams FOR ALL
  USING (is_admin());


-- ─────────────────────────────────────────────────────────────────────────────
-- 6. STORAGE BUCKET POLICIES (Supabase Storage)
-- ─────────────────────────────────────────────────────────────────────────────
-- Note: Bucket creation is done via Supabase Dashboard or CLI.
-- These policies should be applied after creating the bucket 'scorecard-proofs'.
--
-- INSERT: Active subscribers can upload to their own folder.
-- SELECT: Users can view their own uploads; admins can view all.
-- DELETE: Admins only.
--
-- Example (uncomment and apply via Supabase SQL Editor):
--
-- CREATE POLICY "Users upload own scorecards"
--   ON storage.objects FOR INSERT
--   WITH CHECK (
--     bucket_id = 'scorecard-proofs'
--     AND auth.uid()::text = (storage.foldername(name))[1]
--     AND is_active_subscriber()
--   );
--
-- CREATE POLICY "Users view own scorecards"
--   ON storage.objects FOR SELECT
--   USING (
--     bucket_id = 'scorecard-proofs'
--     AND (
--       auth.uid()::text = (storage.foldername(name))[1]
--       OR is_admin()
--     )
--   );
--
-- CREATE POLICY "Admins delete scorecards"
--   ON storage.objects FOR DELETE
--   USING (
--     bucket_id = 'scorecard-proofs'
--     AND is_admin()
--   );


-- =============================================================================
-- END OF SCHEMA
-- =============================================================================
