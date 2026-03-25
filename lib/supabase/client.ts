// =============================================================================
// Supabase Client — Server-side singleton for use in Server Actions / API routes
// =============================================================================
// Two clients are exported:
//   1. `createServerClient()` — uses the user's auth context (respects RLS)
//   2. `createAdminClient()` — uses the service_role key (bypasses RLS)
// =============================================================================

import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Environment variables (set in .env.local)
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

/**
 * Creates a Supabase client that operates under the user's auth context.
 * RLS policies are enforced. Use for all subscriber-facing operations.
 *
 * @param accessToken - The JWT from the user's session (passed from middleware/cookie).
 */
export function createServerClient(accessToken?: string): SupabaseClient {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    },
  });
}

/**
 * Creates a Supabase client with the service_role key.
 * Bypasses ALL RLS — use only for admin operations, webhooks, and cron jobs.
 */
export function createAdminClient(): SupabaseClient {
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
