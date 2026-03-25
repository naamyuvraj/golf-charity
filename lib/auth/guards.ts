// =============================================================================
// withSubscription — Server-Side Subscription Guard (HOC for Server Components)
// =============================================================================
// Provides a reusable pattern for Server Components and Server Actions that
// need to verify the user is authenticated AND has an active subscription.
//
// The middleware already handles route-level protection, but this HOC provides
// defense-in-depth at the component/action level. Use it when:
//   - You need subscription data in the component (not just a gate).
//   - You want to guard individual Server Actions (not just pages).
//   - You need the user's profile and subscription details together.
//
// Note: This complements the middleware — it does NOT replace it.
// =============================================================================

import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { UserProfile, Subscription } from '@/lib/types/database';

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

/** Data available to components/actions after passing the subscription guard. */
export interface AuthenticatedSubscriberContext {
  /** The authenticated user's UUID. */
  userId: string;
  /** The user's profile data. */
  profile: UserProfile;
  /** The user's active subscription. */
  subscription: Subscription;
}

/** Options for the subscription guard. */
export interface SubscriptionGuardOptions {
  /** If true, require admin role instead of subscriber. Default: false. */
  requireAdmin?: boolean;
  /** Custom redirect path if auth fails. Default: '/login'. */
  authRedirect?: string;
  /** Custom redirect path if subscription is inactive. Default: '/subscribe'. */
  subscriptionRedirect?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Guard Function
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Verifies the current user is authenticated and has an active subscription.
 * Redirects if either check fails.
 *
 * Usage in a Server Component:
 * ```tsx
 * export default async function DashboardPage() {
 *   const { userId, profile, subscription } = await requireActiveSubscription();
 *   // ... render with guaranteed active subscriber context
 * }
 * ```
 *
 * Usage in a Server Action:
 * ```ts
 * 'use server';
 * export async function submitScore(formData: FormData) {
 *   const { userId } = await requireActiveSubscription();
 *   // ... safe to proceed
 * }
 * ```
 *
 * @param options - Optional configuration for redirects and role checks.
 * @returns Authenticated subscriber context (never returns if checks fail).
 */
export async function requireActiveSubscription(
  options: SubscriptionGuardOptions = {}
): Promise<AuthenticatedSubscriberContext> {
  const {
    requireAdmin = false,
    authRedirect = '/login',
    subscriptionRedirect = '/subscribe',
  } = options;

  const supabase = await createSupabaseServerClient();

  // ── Step 1: Verify authentication ──────────────────────────────────────
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect(authRedirect);
  }

  // ── Step 2: Fetch user profile ─────────────────────────────────────────
  const { data: profile, error: profileError } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (profileError || !profile) {
    // Profile missing is a critical state — redirect to login
    redirect(authRedirect);
  }

  // ── Step 3: Role check (if admin required) ─────────────────────────────
  if (requireAdmin && profile.role !== 'admin') {
    redirect('/dashboard'); // Non-admins bounce to subscriber dashboard
  }

  // ── Step 4: Verify active subscription (real-time check) ───────────────
  // Admins bypass subscription checks — they have full platform access.
  if (profile.role !== 'admin') {
    const { data: subscription, error: subError } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .limit(1)
      .maybeSingle();

    if (subError || !subscription) {
      redirect(subscriptionRedirect);
    }

    return {
      userId: user.id,
      profile: profile as UserProfile,
      subscription: subscription as Subscription,
    };
  }

  // ── Admin path: return with a mock subscription (admins bypass) ─────────
  // Admins don't need an active subscription. We return a placeholder
  // to keep the return type consistent.
  const { data: adminSub } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('user_id', user.id)
    .limit(1)
    .maybeSingle();

  return {
    userId: user.id,
    profile: profile as UserProfile,
    subscription: (adminSub ?? {}) as Subscription,
  };
}

/**
 * Lightweight version — only checks authentication, not subscription.
 * Use for pages that authenticated users can access regardless of
 * subscription status (e.g., /subscribe, /profile).
 *
 * @returns User ID and profile, or redirects to login.
 */
export async function requireAuthentication(): Promise<{
  userId: string;
  profile: UserProfile;
}> {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profile } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (!profile) {
    redirect('/login');
  }

  return {
    userId: user.id,
    profile: profile as UserProfile,
  };
}
