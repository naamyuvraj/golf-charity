// =============================================================================
// Next.js Proxy — Auth + Real-Time Subscription Status Check
// =============================================================================
// This proxy runs on EVERY request to protected routes. It enforces:
//   1. Authentication: User must have a valid Supabase session.
//   2. Subscription Status: User must have an 'active' subscription for
//      subscriber-gated routes (scores, draws, dashboard, etc.).
//   3. Role-Based Access: Admin routes require 'admin' role.
//
// PRD Requirement: "Real-time subscription status check on EVERY
// authenticated request" [cite: 41, 125].
//
// Architecture:
//   - Uses @supabase/ssr `createServerClient` for cookie-based session.
//   - Session refresh is handled automatically via cookie proxy.
//   - Subscription status is queried fresh on each request (no caching)
//     to satisfy the "real-time" requirement.
//
// Note: Next.js 16 renames "middleware" to "proxy". Functionality is identical.
// =============================================================================

import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

// ─────────────────────────────────────────────────────────────────────────────
// Route Classification
// ─────────────────────────────────────────────────────────────────────────────

/** Routes that require NO authentication (public). */
const PUBLIC_ROUTES = [
  '/',
  '/login',
  '/signup',
  '/subscribe',
  '/auth/callback',
  '/charities',        // charity directory is publicly browsable
];

/** Routes that require authentication + ACTIVE subscription. */
const SUBSCRIBER_ROUTE_PREFIXES = [
  '/scores',
  '/draws',
  '/donations',
  '/settings',
];

/** Routes that require authentication + admin role. */
const ADMIN_ROUTE_PREFIXES = [
  '/admin',
];

/** API routes that bypass proxy (they handle their own auth). */
const BYPASS_PREFIXES = [
  '/api/',
  '/_next',
  '/favicon.ico',
];

// ─────────────────────────────────────────────────────────────────────────────
// Route Matching Helpers
// ─────────────────────────────────────────────────────────────────────────────

function isPublicRoute(pathname: string): boolean {
  return PUBLIC_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
}

function isSubscriberRoute(pathname: string): boolean {
  return SUBSCRIBER_ROUTE_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );
}

function isAdminRoute(pathname: string): boolean {
  return ADMIN_ROUTE_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function shouldBypass(pathname: string): boolean {
  return BYPASS_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

// ─────────────────────────────────────────────────────────────────────────────
// Proxy (formerly Middleware — renamed in Next.js 16)
// ─────────────────────────────────────────────────────────────────────────────

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // ── Skip middleware for static assets, webhooks, etc. ───────────────────
  if (shouldBypass(pathname)) {
    return NextResponse.next();
  }

  // ── Create Supabase client with cookie handling ─────────────────────────
  // We need to create a response object that can carry updated cookies
  // (e.g., refreshed JWT) back to the browser.
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          // Forward cookies to both the request (for downstream) and response
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  // ── Refresh session (important for token rotation) ──────────────────────
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // ── Public routes: allow all ────────────────────────────────────────────
  if (isPublicRoute(pathname)) {
    return supabaseResponse;
  }

  // ── All non-public routes require authentication ────────────────────────
  if (!user) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirectTo', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // ── Admin routes: check role ────────────────────────────────────────────
  if (isAdminRoute(pathname)) {
    const { data: profile } = await supabase
      .from('user_profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (!profile || profile.role !== 'admin') {
      // Non-admins are redirected to the subscriber dashboard
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }

    // Admin users pass through (admins don't need subscription checks)
    return supabaseResponse;
  }

  // ── Subscriber routes: check ACTIVE subscription (real-time) ────────────
  if (isSubscriberRoute(pathname)) {
    // Query subscription status fresh on every request.
    // This satisfies the PRD's "real-time subscription status check"
    // requirement. We do NOT cache this — it must reflect the latest
    // state from Stripe webhooks.
    const { data: subscription } = await supabase
      .from('subscriptions')
      .select('status')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .limit(1)
      .maybeSingle();

    if (!subscription) {
      // No active subscription — redirect to a "subscribe" or "renew" page
      const subscribeUrl = new URL('/subscribe', request.url);
      subscribeUrl.searchParams.set('reason', 'inactive');
      return NextResponse.redirect(subscribeUrl);
    }

    // Active subscriber — allow access
    return supabaseResponse;
  }

  // ── All other authenticated routes (e.g., /profile) ─────────────────────
  return supabaseResponse;
}

// ─────────────────────────────────────────────────────────────────────────────
// Matcher — Only run proxy on app routes (skip static files)
// ─────────────────────────────────────────────────────────────────────────────

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico (favicon)
     * - public files (images, svgs, etc.)
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
