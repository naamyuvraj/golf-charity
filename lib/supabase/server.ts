// =============================================================================
// Supabase Server Client — Next.js App Router (Server Components / Actions)
// =============================================================================
// Uses @supabase/ssr for cookie-based auth in the App Router.
// This is the recommended pattern for server-side Supabase access in Next.js 14+.
// =============================================================================

import { createServerClient as createSSRClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { SupabaseClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

/**
 * Creates a Supabase client for use in Server Components, Server Actions,
 * and Route Handlers. Reads auth cookies automatically.
 *
 * RLS is enforced based on the user's session cookie.
 */
export async function createSupabaseServerClient(): Promise<SupabaseClient> {
  const cookieStore = await cookies();

  return createSSRClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // setAll is called from Server Components where cookies can't be set.
          // This is safe to ignore — the middleware will handle cookie refresh.
        }
      },
    },
  });
}
