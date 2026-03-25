// =============================================================================
// executeDrawEngine — Monthly Draw Engine (Server Action)
// =============================================================================
// Orchestrates the full monthly draw lifecycle:
//   1. Snapshot eligible subscribers and their scores.
//   2. Generate 5 winning numbers (Random or Algorithmic mode).
//   3. Match each subscriber's scores against the winning numbers.
//   4. Classify winners into tiers (5-Match 40%, 4-Match 35%, 3-Match 25%).
//   5. Split tier prizes equally among winners.
//   6. Handle 5-Match jackpot rollover if unclaimed.
//   7. Persist results (or return preview if simulation mode).
//
// PRD References:
//   - Match Tiers & Allocations: [cite: 70]
//   - Prize Splitting: [cite: 72]
//   - Rollover (5-Match only): [cite: 70, 73]
//   - Random vs Algorithmic: [cite: 57-59]
//   - Simulation / Pre-analysis: [cite: 63]
// =============================================================================

'use server';

import { createAdminClient } from '@/lib/supabase/client';
import type {
  Draw,
  DrawResult,
  DrawType,
  MatchTier,
  PrizePool,
  Score,
} from '@/lib/types/database';

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

/** Number of winning numbers drawn per month. */
const WINNING_NUMBER_COUNT = 5;

/** Valid Stableford score range. */
const MIN_NUMBER = 1;
const MAX_NUMBER = 45;

/** Prize pool tier allocation percentages (must sum to 1.0). */
const TIER_ALLOCATIONS: Record<MatchTier, number> = {
  five_match: 0.40,   // 40% — rolls over if unclaimed
  four_match: 0.35,   // 35% — no rollover
  three_match: 0.25,  // 25% — no rollover
} as const;

/** Minimum matches required to qualify for a tier prize. */
const TIER_THRESHOLDS: Record<number, MatchTier> = {
  5: 'five_match',
  4: 'four_match',
  3: 'three_match',
};

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

/** Input parameters for the draw engine. */
export interface DrawEngineInput {
  /** How to generate winning numbers. */
  type: DrawType;
  /** If true, do NOT persist results — return a preview for admin review. */
  isSimulation: boolean;
  /** Draw date (first of month, YYYY-MM-DD). Used to identify the draw. */
  drawDate: string;
  /** Country code to scope the draw (multi-country support). */
  countryCode?: string;
  /** Admin user ID who is triggering the draw. */
  adminUserId: string;
  /** Total prize pool amount for this draw (calculated from subscription revenue). */
  totalPoolAmount: number;
}

/** Result from matching a single subscriber's scores against winning numbers. */
interface SubscriberMatchResult {
  userId: string;
  matchedCount: number;
  matchedScores: number[];
  tier: MatchTier | null;
}

/** Per-tier summary with winners and prize distribution. */
interface TierResult {
  tier: MatchTier;
  baseAmount: number;
  rolloverAmount: number;
  totalAmount: number;
  winnerCount: number;
  perWinnerAmount: number;
  isClaimed: boolean;
  winners: SubscriberMatchResult[];
}

/** Complete draw engine output. */
export interface DrawEngineResult {
  success: boolean;
  /** Whether this was a simulation (preview only, not persisted). */
  isSimulation: boolean;
  /** The draw record (created or updated). */
  draw: Partial<Draw> | null;
  /** The 5 winning numbers generated. */
  winningNumbers: number[];
  /** Per-tier breakdown with winners and prize amounts. */
  tierResults: TierResult[];
  /** All subscriber match results (including non-winners). */
  allResults: SubscriberMatchResult[];
  /** Summary statistics. */
  stats: {
    eligibleSubscribers: number;
    totalWinners: number;
    totalPrizeDistributed: number;
    rolloverToNextMonth: number;
  };
  /** Error message if success is false. */
  error?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Number Generation — Random Mode
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Generates N unique random numbers in the range [MIN_NUMBER, MAX_NUMBER].
 * Uses Fisher-Yates partial shuffle for unbiased selection.
 *
 * @param count - How many unique numbers to generate.
 * @returns Array of unique random integers, sorted ascending.
 */
function generateRandomNumbers(count: number): number[] {
  // Build the full pool [1..45]
  const pool: number[] = [];
  for (let i = MIN_NUMBER; i <= MAX_NUMBER; i++) {
    pool.push(i);
  }

  // Fisher-Yates partial shuffle: pick `count` items from the pool
  for (let i = pool.length - 1; i > pool.length - 1 - count; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  // Take the last `count` items (the shuffled ones)
  return pool.slice(pool.length - count).sort((a, b) => a - b);
}

// ─────────────────────────────────────────────────────────────────────────────
// Number Generation — Algorithmic Mode (Frequency-Weighted)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Builds a frequency map of all scores across eligible subscribers.
 * Each score value (1–45) gets a count of how often it appears.
 *
 * @param allScores - Flat array of all eligible subscribers' scores.
 * @returns Map from score value → occurrence count.
 */
function buildFrequencyMap(allScores: Score[]): Map<number, number> {
  const freqMap = new Map<number, number>();

  // Initialize all possible scores with 0 frequency
  for (let i = MIN_NUMBER; i <= MAX_NUMBER; i++) {
    freqMap.set(i, 0);
  }

  // Count occurrences
  for (const s of allScores) {
    freqMap.set(s.score, (freqMap.get(s.score) ?? 0) + 1);
  }

  return freqMap;
}

/**
 * Generates winning numbers using frequency-weighted selection.
 *
 * Strategy: Combines MOST frequent and LEAST frequent scores to create
 * a balanced but non-random distribution. This rewards both common and
 * uncommon scoring patterns.
 *
 * Weighting formula:
 *   - Inverse frequency weight: numbers that appear LESS get higher weight
 *   - This gives rarer scores a better chance of being selected,
 *     creating a more interesting/unpredictable draw while still being
 *     influenced by actual player data.
 *
 * @param allScores - All eligible subscribers' scores.
 * @param count - How many numbers to generate.
 * @returns Array of weighted-selected numbers, sorted ascending.
 */
function generateAlgorithmicNumbers(
  allScores: Score[],
  count: number
): number[] {
  const freqMap = buildFrequencyMap(allScores);

  // Calculate inverse-frequency weights.
  // Higher weight = less frequently scored = more likely to be drawn.
  // We add 1 to avoid division by zero for scores that never appear.
  const maxFreq = Math.max(...freqMap.values()) + 1;
  const weights: Array<{ number: number; weight: number }> = [];

  for (const [num, freq] of freqMap) {
    // Inverse weight: rare scores get higher weight
    // Blend: 60% inverse-frequency + 40% direct-frequency
    // This balances between "rewarding common scores" and "making it interesting"
    const inverseWeight = maxFreq - freq;
    const directWeight = freq;
    const blendedWeight = 0.6 * inverseWeight + 0.4 * directWeight + 1; // +1 floor
    weights.push({ number: num, weight: blendedWeight });
  }

  // Weighted random selection without replacement
  const selected: number[] = [];
  const remaining = [...weights];

  for (let i = 0; i < count && remaining.length > 0; i++) {
    const totalWeight = remaining.reduce((sum, w) => sum + w.weight, 0);
    let random = Math.random() * totalWeight;

    for (let j = 0; j < remaining.length; j++) {
      random -= remaining[j].weight;
      if (random <= 0) {
        selected.push(remaining[j].number);
        remaining.splice(j, 1); // Remove to prevent duplicates
        break;
      }
    }
  }

  return selected.sort((a, b) => a - b);
}

// ─────────────────────────────────────────────────────────────────────────────
// Score Matching
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Matches a single subscriber's scores against the winning numbers.
 * A "match" is when one of the user's 5 retained scores equals a winning number.
 *
 * @param userScores - The user's retained scores (max 5).
 * @param winningNumbers - The 5 winning numbers for this draw.
 * @returns Match result with count, matched values, and tier classification.
 */
function matchSubscriberScores(
  userId: string,
  userScores: Score[],
  winningNumbers: number[]
): SubscriberMatchResult {
  const winningSet = new Set(winningNumbers);

  // Find which of the user's score VALUES match any winning number.
  // Each score value is checked independently (duplicates in user scores
  // can match the same winning number, but each winning number only
  // counts once toward the match count).
  const matchedScoreValues = new Set<number>();
  for (const s of userScores) {
    if (winningSet.has(s.score)) {
      matchedScoreValues.add(s.score);
    }
  }

  const matchedCount = matchedScoreValues.size;
  const tier: MatchTier | null = TIER_THRESHOLDS[matchedCount] ?? null;

  return {
    userId,
    matchedCount,
    matchedScores: Array.from(matchedScoreValues).sort((a, b) => a - b),
    tier,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Prize Distribution
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Calculates prize distribution across all three tiers.
 *
 * Rules:
 *   - Each tier gets a fixed percentage of the total pool.
 *   - 5-Match tier includes any rollover from previous unclaimed draws.
 *   - Prizes within a tier are split equally among winners.
 *   - If a tier has no winners, 5-Match amount rolls over; 3/4-Match does NOT.
 *
 * @param totalPoolAmount - Total prize pool for this draw.
 * @param matchResults - All subscriber match results.
 * @param previousRollover - Accumulated 5-Match rollover from prior draws.
 * @returns Per-tier results with prize calculations.
 */
function calculatePrizeDistribution(
  totalPoolAmount: number,
  matchResults: SubscriberMatchResult[],
  previousRollover: number
): TierResult[] {
  const tiers: MatchTier[] = ['five_match', 'four_match', 'three_match'];

  return tiers.map((tier) => {
    // Base allocation from this month's pool
    const baseAmount = roundToTwoDecimals(
      totalPoolAmount * TIER_ALLOCATIONS[tier]
    );

    // Only 5-match tier receives rollover from previous unclaimed draws
    const rolloverAmount = tier === 'five_match' ? previousRollover : 0;
    const totalAmount = roundToTwoDecimals(baseAmount + rolloverAmount);

    // Find winners for this tier
    const winners = matchResults.filter((r) => r.tier === tier);
    const winnerCount = winners.length;

    // Split equally among winners (if any)
    const isClaimed = winnerCount > 0;
    const perWinnerAmount = isClaimed
      ? roundToTwoDecimals(totalAmount / winnerCount)
      : 0;

    return {
      tier,
      baseAmount,
      rolloverAmount,
      totalAmount,
      winnerCount,
      perWinnerAmount,
      isClaimed,
      winners,
    };
  });
}

/**
 * Rounds a number to 2 decimal places (for currency precision).
 * Uses Math.round to avoid floating-point drift.
 */
function roundToTwoDecimals(value: number): number {
  return Math.round(value * 100) / 100;
}

// ─────────────────────────────────────────────────────────────────────────────
// Rollover Logic
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Fetches the accumulated 5-Match rollover from the most recent prior draw.
 * If the previous draw's 5-Match tier was unclaimed, its total_amount
 * becomes this draw's rollover.
 *
 * @param drawDate - Current draw date (to find the previous one).
 * @param countryCode - Country scope.
 * @returns The rollover amount (0 if previous draw was claimed or doesn't exist).
 */
async function getPreviousRollover(
  drawDate: string,
  countryCode: string
): Promise<number> {
  const supabase = createAdminClient();

  // Find the most recent published draw BEFORE this one
  const { data: previousDraw, error: drawError } = await supabase
    .from('draws')
    .select('id')
    .lt('draw_date', drawDate)
    .eq('country_code', countryCode)
    .eq('status', 'published')
    .order('draw_date', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (drawError || !previousDraw) {
    // No previous draw exists — no rollover
    return 0;
  }

  // Check the 5-match prize pool from the previous draw
  const { data: prevPool, error: poolError } = await supabase
    .from('prize_pools')
    .select('total_amount, is_claimed')
    .eq('draw_id', previousDraw.id)
    .eq('tier', 'five_match')
    .maybeSingle();

  if (poolError || !prevPool) {
    return 0;
  }

  // If unclaimed, the entire 5-match total rolls over
  return prevPool.is_claimed ? 0 : (prevPool.total_amount as number);
}

// ─────────────────────────────────────────────────────────────────────────────
// Data Fetching
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Fetches all active subscribers and their scores for a given country.
 *
 * @param countryCode - Country scope for the draw.
 * @returns Map of userId → Score[] (the user's retained scores).
 */
async function fetchEligibleSubscribersWithScores(
  countryCode: string
): Promise<Map<string, Score[]>> {
  const supabase = createAdminClient();

  // Step 1: Get all active subscribers in this country
  const { data: activeProfiles, error: profileError } = await supabase
    .from('user_profiles')
    .select('id')
    .eq('country_code', countryCode)
    .eq('role', 'subscriber');

  if (profileError) {
    throw new Error(`Failed to fetch profiles: ${profileError.message}`);
  }

  if (!activeProfiles || activeProfiles.length === 0) {
    return new Map();
  }

  const userIds = activeProfiles.map((p) => p.id);

  // Step 2: Filter to only those with active subscriptions
  const { data: activeSubs, error: subError } = await supabase
    .from('subscriptions')
    .select('user_id')
    .in('user_id', userIds)
    .eq('status', 'active');

  if (subError) {
    throw new Error(`Failed to fetch subscriptions: ${subError.message}`);
  }

  const activeUserIds = new Set((activeSubs ?? []).map((s) => s.user_id));

  if (activeUserIds.size === 0) {
    return new Map();
  }

  // Step 3: Fetch scores for all active subscribers
  const { data: scores, error: scoreError } = await supabase
    .from('scores')
    .select('*')
    .in('user_id', Array.from(activeUserIds))
    .order('created_at', { ascending: false });

  if (scoreError) {
    throw new Error(`Failed to fetch scores: ${scoreError.message}`);
  }

  // Group scores by user
  const userScoresMap = new Map<string, Score[]>();
  for (const uid of activeUserIds) {
    userScoresMap.set(uid, []);
  }
  for (const score of (scores ?? []) as Score[]) {
    const userScores = userScoresMap.get(score.user_id);
    if (userScores) {
      userScores.push(score);
    }
  }

  return userScoresMap;
}

// ─────────────────────────────────────────────────────────────────────────────
// Persistence — Write draw results to the database
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Persists the complete draw results to the database.
 * Creates/updates the draw record, winning numbers, prize pools, and
 * individual draw results.
 *
 * @param input - Original draw input parameters.
 * @param winningNumbers - The 5 generated numbers.
 * @param tierResults - Per-tier prize distribution.
 * @param allResults - All subscriber match results.
 * @param status - Draw status to set ('simulated' or 'published').
 * @returns The created/updated draw record.
 */
async function persistDrawResults(
  input: DrawEngineInput,
  winningNumbers: number[],
  tierResults: TierResult[],
  allResults: SubscriberMatchResult[],
  status: 'simulated' | 'published'
): Promise<Draw> {
  const supabase = createAdminClient();

  // ── Upsert the draw record ──────────────────────────────────────────────
  const { data: draw, error: drawError } = await supabase
    .from('draws')
    .upsert(
      {
        draw_date: input.drawDate,
        country_code: input.countryCode ?? 'GB',
        status,
        draw_type: input.type,
        eligible_subscriber_count: allResults.length,
        total_pool_amount: input.totalPoolAmount,
        executed_at: new Date().toISOString(),
        published_at: status === 'published' ? new Date().toISOString() : null,
        created_by: input.adminUserId,
      },
      { onConflict: 'draw_date' }
    )
    .select()
    .single();

  if (drawError || !draw) {
    throw new Error(`Failed to upsert draw: ${drawError?.message}`);
  }

  const drawId = draw.id;

  // ── Clear previous results for this draw (re-run / re-simulation) ──────
  await supabase.from('draw_winning_numbers').delete().eq('draw_id', drawId);
  await supabase.from('draw_results').delete().eq('draw_id', drawId);
  await supabase.from('prize_pools').delete().eq('draw_id', drawId);

  // ── Insert winning numbers ─────────────────────────────────────────────
  const winningNumberRows = winningNumbers.map((num, idx) => ({
    draw_id: drawId,
    position: idx + 1,
    number: num,
  }));

  const { error: wnError } = await supabase
    .from('draw_winning_numbers')
    .insert(winningNumberRows);

  if (wnError) {
    throw new Error(`Failed to insert winning numbers: ${wnError.message}`);
  }

  // ── Insert prize pool tiers ────────────────────────────────────────────
  const prizePoolRows = tierResults.map((tr) => ({
    draw_id: drawId,
    tier: tr.tier,
    base_amount: tr.baseAmount,
    rollover_amount: tr.rolloverAmount,
    winner_count: tr.winnerCount,
    per_winner_amount: tr.perWinnerAmount,
    is_claimed: tr.isClaimed,
  }));

  const { error: ppError } = await supabase
    .from('prize_pools')
    .insert(prizePoolRows);

  if (ppError) {
    throw new Error(`Failed to insert prize pools: ${ppError.message}`);
  }

  // ── Insert individual draw results (including non-winners) ─────────────
  // We store ALL subscriber results so we have a complete audit trail.
  const drawResultRows = allResults.map((r) => ({
    draw_id: drawId,
    user_id: r.userId,
    matched_count: r.matchedCount,
    tier: r.tier,
    prize_amount:
      r.tier
        ? tierResults.find((t) => t.tier === r.tier)?.perWinnerAmount ?? 0
        : 0,
    matched_scores: r.matchedScores,
  }));

  // Batch insert in chunks of 500 to avoid payload limits
  const BATCH_SIZE = 500;
  for (let i = 0; i < drawResultRows.length; i += BATCH_SIZE) {
    const batch = drawResultRows.slice(i, i + BATCH_SIZE);
    const { error: drError } = await supabase
      .from('draw_results')
      .insert(batch);

    if (drError) {
      throw new Error(
        `Failed to insert draw results (batch ${i / BATCH_SIZE}): ${drError.message}`
      );
    }
  }

  return draw as Draw;
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Engine Entry Point
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Executes the monthly draw engine.
 *
 * Supports two modes:
 *   - **Simulation (isSimulation=true):** Calculates everything but does NOT
 *     persist to the database. Returns a preview for admin to review.
 *   - **Live (isSimulation=false):** Calculates and persists all results.
 *     Sets draw status to 'published'.
 *
 * Supports two number generation strategies:
 *   - **Random:** Pure RNG with Fisher-Yates shuffle.
 *   - **Algorithmic:** Weighted by score frequency (blend of inverse + direct).
 *
 * @param input - Draw parameters (type, simulation flag, date, pool amount).
 * @returns Complete draw results with tier breakdowns and statistics.
 */
export async function executeDrawEngine(
  input: DrawEngineInput
): Promise<DrawEngineResult> {
  const countryCode = input.countryCode ?? 'GB';

  try {
    // ── Step 1: Fetch eligible subscribers and their scores ───────────────
    const userScoresMap = await fetchEligibleSubscribersWithScores(countryCode);

    if (userScoresMap.size === 0) {
      return {
        success: false,
        isSimulation: input.isSimulation,
        draw: null,
        winningNumbers: [],
        tierResults: [],
        allResults: [],
        stats: {
          eligibleSubscribers: 0,
          totalWinners: 0,
          totalPrizeDistributed: 0,
          rolloverToNextMonth: 0,
        },
        error: 'No eligible subscribers found for this draw.',
      };
    }

    // Flatten all scores for algorithmic mode frequency analysis
    const allScoresFlat: Score[] = [];
    for (const scores of userScoresMap.values()) {
      allScoresFlat.push(...scores);
    }

    // ── Step 2: Generate winning numbers ──────────────────────────────────
    const winningNumbers =
      input.type === 'random'
        ? generateRandomNumbers(WINNING_NUMBER_COUNT)
        : generateAlgorithmicNumbers(allScoresFlat, WINNING_NUMBER_COUNT);

    // ── Step 3: Match each subscriber's scores ────────────────────────────
    const allResults: SubscriberMatchResult[] = [];
    for (const [userId, scores] of userScoresMap) {
      const matchResult = matchSubscriberScores(userId, scores, winningNumbers);
      allResults.push(matchResult);
    }

    // ── Step 4: Get rollover from previous draw ───────────────────────────
    const previousRollover = await getPreviousRollover(
      input.drawDate,
      countryCode
    );

    // ── Step 5: Calculate prize distribution ──────────────────────────────
    const tierResults = calculatePrizeDistribution(
      input.totalPoolAmount,
      allResults,
      previousRollover
    );

    // ── Step 6: Calculate statistics ──────────────────────────────────────
    const totalWinners = tierResults.reduce(
      (sum, tr) => sum + tr.winnerCount,
      0
    );
    const totalPrizeDistributed = tierResults.reduce(
      (sum, tr) => (tr.isClaimed ? sum + tr.totalAmount : sum),
      0
    );

    // 5-Match rollover to next month: if unclaimed, carry forward the total
    const fiveMatchTier = tierResults.find((t) => t.tier === 'five_match')!;
    const rolloverToNextMonth = fiveMatchTier.isClaimed
      ? 0
      : fiveMatchTier.totalAmount;

    const stats = {
      eligibleSubscribers: userScoresMap.size,
      totalWinners,
      totalPrizeDistributed: roundToTwoDecimals(totalPrizeDistributed),
      rolloverToNextMonth: roundToTwoDecimals(rolloverToNextMonth),
    };

    // ── Step 7: Persist or return preview ─────────────────────────────────
    let draw: Partial<Draw> | null = null;

    if (input.isSimulation) {
      // Simulation mode: persist with 'simulated' status so admin can review
      // in the dashboard, but results are NOT visible to subscribers (RLS).
      draw = await persistDrawResults(
        input,
        winningNumbers,
        tierResults,
        allResults,
        'simulated'
      );
    } else {
      // Live mode: persist and publish immediately
      draw = await persistDrawResults(
        input,
        winningNumbers,
        tierResults,
        allResults,
        'published'
      );
    }

    return {
      success: true,
      isSimulation: input.isSimulation,
      draw,
      winningNumbers,
      tierResults,
      allResults,
      stats,
    };
  } catch (err) {
    const errorMessage =
      err instanceof Error ? err.message : 'Unknown error in draw engine';

    console.error(`[executeDrawEngine] Fatal error: ${errorMessage}`);

    return {
      success: false,
      isSimulation: input.isSimulation,
      draw: null,
      winningNumbers: [],
      tierResults: [],
      allResults: [],
      stats: {
        eligibleSubscribers: 0,
        totalWinners: 0,
        totalPrizeDistributed: 0,
        rolloverToNextMonth: 0,
      },
      error: errorMessage,
    };
  }
}

/**
 * Promotes a simulated draw to published status.
 * Called by admin after reviewing simulation results.
 *
 * @param drawId - The UUID of the simulated draw to publish.
 * @returns Updated draw record.
 */
export async function publishSimulatedDraw(
  drawId: string
): Promise<{ success: boolean; draw?: Draw; error?: string }> {
  const supabase = createAdminClient();

  // Verify the draw exists and is in 'simulated' status
  const { data: existingDraw, error: fetchError } = await supabase
    .from('draws')
    .select('*')
    .eq('id', drawId)
    .eq('status', 'simulated')
    .single();

  if (fetchError || !existingDraw) {
    return {
      success: false,
      error: fetchError?.message ?? 'Draw not found or not in simulated status.',
    };
  }

  // Update status to published
  const { data: updatedDraw, error: updateError } = await supabase
    .from('draws')
    .update({
      status: 'published',
      published_at: new Date().toISOString(),
    })
    .eq('id', drawId)
    .select()
    .single();

  if (updateError || !updatedDraw) {
    return {
      success: false,
      error: updateError?.message ?? 'Failed to publish draw.',
    };
  }

  return {
    success: true,
    draw: updatedDraw as Draw,
  };
}
