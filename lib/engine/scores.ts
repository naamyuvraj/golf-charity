// =============================================================================
// updateUserScores — FIFO Score Management (Server Action)
// =============================================================================
// Business Rule: Each user retains ONLY the 5 most recent Stableford scores.
// When a 6th score is inserted, the oldest is evicted (FIFO queue).
//
// Defense-in-Depth Strategy:
//   Layer 1: PostgreSQL trigger (`enforce_score_fifo_limit`) in schema.sql
//   Layer 2: This application-layer enforcement (pre-validation + post-cleanup)
//
// This ensures correctness even if the DB trigger is accidentally dropped or
// if a race condition occurs with concurrent inserts.
// =============================================================================

'use server';

import { createServerClient, createAdminClient } from '@/lib/supabase/client';
import type { Score } from '@/lib/types/database';

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

/** Maximum number of scores retained per user (FIFO cap). */
const MAX_SCORES_PER_USER = 5;

/** Stableford score valid range. */
const MIN_SCORE = 1;
const MAX_SCORE = 45;

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

/** Input payload for adding a new score. */
export interface AddScoreInput {
  /** The authenticated user's UUID. */
  userId: string;
  /** Stableford score (1–45). */
  score: number;
  /** Date the round was played (YYYY-MM-DD). */
  playedAt: string;
}

/** Standardized return type for all score operations. */
export interface ScoreOperationResult {
  success: boolean;
  /** The user's current scores after the operation (newest first). */
  scores: Score[];
  /** Number of scores evicted by FIFO logic (0 or 1 in normal cases). */
  evictedCount: number;
  /** Error message if success is false. */
  error?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Validation Helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Validates a Stableford score value.
 * @throws Error with descriptive message if invalid.
 */
function validateScore(score: number): void {
  if (!Number.isInteger(score)) {
    throw new Error(`Score must be an integer. Received: ${score}`);
  }
  if (score < MIN_SCORE || score > MAX_SCORE) {
    throw new Error(
      `Score must be between ${MIN_SCORE} and ${MAX_SCORE}. Received: ${score}`
    );
  }
}

/**
 * Validates a played_at date string.
 * Must be YYYY-MM-DD format and not in the future.
 */
function validatePlayedAt(playedAt: string): void {
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRegex.test(playedAt)) {
    throw new Error(`playedAt must be YYYY-MM-DD format. Received: ${playedAt}`);
  }
  const parsed = new Date(playedAt);
  if (isNaN(parsed.getTime())) {
    throw new Error(`playedAt is not a valid date. Received: ${playedAt}`);
  }
  // Scores cannot be from the future
  const today = new Date();
  today.setHours(23, 59, 59, 999); // allow today's date
  if (parsed > today) {
    throw new Error(`playedAt cannot be a future date. Received: ${playedAt}`);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Core Functions
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Fetches the user's current scores ordered by created_at DESC (newest first).
 *
 * @param userId - The user's UUID.
 * @param accessToken - Optional JWT for RLS-respecting queries.
 * @returns Array of Score rows, newest first.
 */
export async function getUserScores(
  userId: string,
  accessToken?: string
): Promise<Score[]> {
  const supabase = accessToken
    ? createServerClient(accessToken)
    : createAdminClient();

  const { data, error } = await supabase
    .from('scores')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Failed to fetch scores: ${error.message}`);
  }

  return (data as Score[]) ?? [];
}

/**
 * Adds a new Stableford score for a user, enforcing the 5-score FIFO cap.
 *
 * Flow:
 *   1. Validate input (range, date format, not future).
 *   2. Insert the new score into the `scores` table.
 *      → The DB trigger (`trg_scores_fifo`) will auto-delete the oldest
 *        if count exceeds 5.
 *   3. As a safety net, perform an application-layer cleanup:
 *      fetch all scores and delete any beyond the 5 most recent.
 *   4. Return the final state of the user's scores.
 *
 * @param input - Score data (userId, score, playedAt).
 * @param accessToken - Optional JWT for RLS-respecting operations.
 * @returns ScoreOperationResult with final score list and eviction count.
 */
export async function updateUserScores(
  input: AddScoreInput,
  accessToken?: string
): Promise<ScoreOperationResult> {
  const { userId, score, playedAt } = input;

  // ── Step 1: Validate ────────────────────────────────────────────────────
  try {
    validateScore(score);
    validatePlayedAt(playedAt);
  } catch (validationError) {
    return {
      success: false,
      scores: [],
      evictedCount: 0,
      error: (validationError as Error).message,
    };
  }

  const supabase = accessToken
    ? createServerClient(accessToken)
    : createAdminClient();

  // ── Step 2: Insert new score ────────────────────────────────────────────
  // The DB trigger handles FIFO eviction, but we also track it app-side.
  const { error: insertError } = await supabase
    .from('scores')
    .insert({
      user_id: userId,
      score,
      played_at: playedAt,
    });

  if (insertError) {
    return {
      success: false,
      scores: [],
      evictedCount: 0,
      error: `Failed to insert score: ${insertError.message}`,
    };
  }

  // ── Step 3: Application-layer FIFO safety net ───────────────────────────
  // Fetch all scores for this user, ordered newest-first.
  // If the DB trigger worked correctly, there should be at most 5.
  // If not (e.g., trigger disabled), we clean up here.
  const allScores = await getUserScores(userId, accessToken);
  let evictedCount = 0;

  if (allScores.length > MAX_SCORES_PER_USER) {
    // Identify scores beyond the 5 most recent (these need eviction)
    const scoresToEvict = allScores.slice(MAX_SCORES_PER_USER);
    const idsToEvict = scoresToEvict.map((s) => s.id);

    const { error: deleteError } = await supabase
      .from('scores')
      .delete()
      .in('id', idsToEvict);

    if (deleteError) {
      // Non-fatal: log but don't fail the whole operation.
      // The DB trigger should have handled this anyway.
      console.error(
        `[updateUserScores] App-layer FIFO cleanup failed: ${deleteError.message}`
      );
    } else {
      evictedCount = idsToEvict.length;
    }
  }

  // ── Step 4: Return final state ─────────────────────────────────────────
  const finalScores = await getUserScores(userId, accessToken);

  return {
    success: true,
    scores: finalScores,
    evictedCount,
  };
}

/**
 * Deletes a specific score by ID (only if owned by the user).
 *
 * @param userId - The user's UUID.
 * @param scoreId - The score row UUID to delete.
 * @param accessToken - Optional JWT for RLS-respecting operations.
 * @returns ScoreOperationResult with updated score list.
 */
export async function deleteUserScore(
  userId: string,
  scoreId: string,
  accessToken?: string
): Promise<ScoreOperationResult> {
  const supabase = accessToken
    ? createServerClient(accessToken)
    : createAdminClient();

  const { error } = await supabase
    .from('scores')
    .delete()
    .eq('id', scoreId)
    .eq('user_id', userId); // RLS + app-layer ownership check

  if (error) {
    return {
      success: false,
      scores: [],
      evictedCount: 0,
      error: `Failed to delete score: ${error.message}`,
    };
  }

  const finalScores = await getUserScores(userId, accessToken);

  return {
    success: true,
    scores: finalScores,
    evictedCount: 0,
  };
}
