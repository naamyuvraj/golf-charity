// =============================================================================
// Database Types — Mirrors the PostgreSQL enums and table shapes from schema.sql
// =============================================================================
// These types are the TypeScript source-of-truth for all DB interactions.
// In production, you'd generate these via `supabase gen types typescript`.
// We define them manually here for strict typing during development.
// =============================================================================

// ─────────────────────────────────────────────────────────────────────────────
// Enum Types (mirrors CREATE TYPE statements in schema.sql)
// ─────────────────────────────────────────────────────────────────────────────

export type UserRole = 'subscriber' | 'admin';

export type SubscriptionStatus =
  | 'trialing'
  | 'active'
  | 'past_due'
  | 'canceled'
  | 'incomplete'
  | 'paused';

export type SubscriptionPlan = 'monthly' | 'yearly';

export type DrawStatus = 'pending' | 'simulated' | 'published';

export type DrawType = 'random' | 'algorithmic';

export type MatchTier = 'five_match' | 'four_match' | 'three_match';

export type VerificationStatus = 'pending' | 'approved' | 'rejected' | 'paid';

// ─────────────────────────────────────────────────────────────────────────────
// Table Row Types
// ─────────────────────────────────────────────────────────────────────────────

/** Extends auth.users with app-specific profile data. */
export interface UserProfile {
  id: string;                    // UUID — FK to auth.users
  role: UserRole;
  full_name: string | null;
  display_name: string | null;
  avatar_url: string | null;
  country_code: string;          // ISO 3166-1 alpha-2
  team_id: string | null;        // UUID — FK to teams
  default_charity_pct: number;   // 10.00–100.00
  created_at: string;            // ISO 8601 timestamptz
  updated_at: string;
}

/** Stripe subscription mirror. Updated by webhook handler. */
export interface Subscription {
  id: string;
  user_id: string;
  stripe_customer_id: string;
  stripe_subscription_id: string;
  status: SubscriptionStatus;
  plan: SubscriptionPlan;
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  canceled_at: string | null;
  created_at: string;
  updated_at: string;
}

/** A single Stableford score entry. */
export interface Score {
  id: string;
  user_id: string;
  score: number;                 // 1–45
  played_at: string;             // DATE (YYYY-MM-DD)
  created_at: string;
}

/** Charity directory entry. */
export interface Charity {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  website_url: string | null;
  logo_url: string | null;
  country_code: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/** User → Charity link with donation percentage. */
export interface UserCharitySelection {
  id: string;
  user_id: string;
  charity_id: string;
  donation_pct: number;          // 10.00–100.00
  is_primary: boolean;
  created_at: string;
  updated_at: string;
}

/** Monthly draw header. */
export interface Draw {
  id: string;
  draw_date: string;             // DATE
  country_code: string;
  status: DrawStatus;
  draw_type: DrawType | null;
  eligible_subscriber_count: number;
  total_pool_amount: number;
  executed_at: string | null;
  published_at: string | null;
  created_by: string | null;     // UUID — admin who triggered
  created_at: string;
  updated_at: string;
}

/** One of the 5 winning numbers for a draw. */
export interface DrawWinningNumber {
  id: string;
  draw_id: string;
  position: number;              // 1–5
  number: number;                // 1–45
  created_at: string;
}

/** Per-tier prize allocation for a draw. */
export interface PrizePool {
  id: string;
  draw_id: string;
  tier: MatchTier;
  base_amount: number;
  rollover_amount: number;
  total_amount: number;          // computed: base + rollover
  winner_count: number;
  per_winner_amount: number;
  is_claimed: boolean;
  created_at: string;
  updated_at: string;
}

/** Per-user match result for a draw. */
export interface DrawResult {
  id: string;
  draw_id: string;
  user_id: string;
  matched_count: number;         // 0–5
  tier: MatchTier | null;        // null if <3 matches
  prize_amount: number;
  matched_scores: number[] | null; // JSONB array
  created_at: string;
}

/** Scorecard proof upload and admin review lifecycle. */
export interface WinnerVerification {
  id: string;
  draw_result_id: string;
  user_id: string;
  image_url: string;
  status: VerificationStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Independent one-off donation. */
export interface Donation {
  id: string;
  user_id: string;
  charity_id: string;
  amount: number;
  currency: string;              // ISO 4217 (e.g. 'GBP')
  stripe_payment_id: string | null;
  created_at: string;
}

/** Organisation / corporate team. */
export interface Team {
  id: string;
  name: string;
  country_code: string;
  created_at: string;
  updated_at: string;
}
