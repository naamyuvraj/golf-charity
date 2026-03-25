// =============================================================================
// NavBar — Global Navigation Component
// =============================================================================
// Auth-aware navigation with glass-morphism effect.
// Shows Sign In / Subscribe for unauthenticated users.
// Shows Dashboard / Sign Out for authenticated users.
// =============================================================================

'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { createBrowserClient } from '@supabase/ssr';

export default function NavBar() {
  const pathname = usePathname();
  const [user, setUser] = useState<any>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user);
      if (data.user) {
        supabase
          .from('user_profiles')
          .select('role')
          .eq('id', data.user.id)
          .single()
          .then(({ data: profile }) => {
            if (profile?.role === 'admin') setIsAdmin(true);
          });
      }
    });
  }, []);

  async function handleSignOut() {
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
    await supabase.auth.signOut();
    window.location.href = '/';
  }

  // Hide nav on login page
  if (pathname === '/login') return null;

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-[var(--color-obsidian)]/80 backdrop-blur-lg border-b border-[var(--color-border)]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 group">
            <div className="w-4 h-4 rounded-sm bg-[var(--color-gold)] shadow-[0_0_10px_rgba(212,175,55,0.4)] transition-transform group-hover:rotate-45" />
            <span
              className="font-monument text-lg tracking-tight"
            >
              <span className="gradient-text-gold">GolfCharity</span>
            </span>
          </Link>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center gap-1">
            <Link
              href="/charities"
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                pathname === '/charities'
                  ? 'text-[var(--color-gold)] bg-white/5'
                  : 'text-[var(--color-text-secondary)] hover:text-white'
              }`}
            >
              Charities
            </Link>

            {user ? (
              <>
                <Link
                  href="/dashboard"
                  className={`px-3 py-2 rounded-[var(--radius-md)] text-sm font-medium transition-colors ${
                    pathname === '/dashboard'
                      ? 'text-[var(--color-gold)] bg-white/5'
                      : 'text-[var(--color-text-secondary)] hover:text-white'
                  }`}
                >
                  Dashboard
                </Link>
                {isAdmin && (
                  <Link
                    href="/admin"
                    className={`px-3 py-2 rounded-[var(--radius-md)] text-sm font-medium transition-colors ${
                      pathname.startsWith('/admin')
                        ? 'text-[var(--color-gold)] bg-white/5'
                        : 'text-[var(--color-text-secondary)] hover:text-white'
                    }`}
                  >
                    Admin
                  </Link>
                )}
                <Link
                  href="/profile"
                  className={`px-3 py-2 rounded-[var(--radius-md)] text-sm font-medium transition-colors ${
                    pathname === '/profile'
                      ? 'text-[var(--color-gold)] bg-white/5'
                      : 'text-[var(--color-text-secondary)] hover:text-white'
                  }`}
                >
                  Profile
                </Link>
                <button
                  onClick={handleSignOut}
                  className="btn-ghost ml-2 !py-2 !px-4 !text-xs"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className="btn-ghost ml-2 !py-2 !px-4 !text-xs">
                  Sign In
                </Link>
                <Link href="/subscribe" className="btn-primary ml-1 !py-2 !px-4 !text-xs">
                  Subscribe
                </Link>
              </>
            )}
          </div>

          {/* Mobile hamburger */}
          <button
            className="md:hidden p-2 rounded-lg text-[var(--color-text-secondary)] hover:bg-white/5 hover:text-white transition-colors"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle menu"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
              {menuOpen ? (
                <path d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" />
              ) : (
                <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="1.5" fill="none" />
              )}
            </svg>
          </button>
        </div>

        {/* Mobile menu */}
        {menuOpen && (
          <div className="md:hidden border-t border-[var(--color-border)] py-3 space-y-1 animate-fade-in">
            <Link href="/charities" className="block px-3 py-2 rounded-[var(--radius-md)] text-sm font-medium text-[var(--color-text-secondary)] hover:bg-white/5 hover:text-white">
              Charities
            </Link>
            {user ? (
              <>
                <Link href="/dashboard" className="block px-3 py-2 rounded-[var(--radius-md)] text-sm font-medium text-[var(--color-text-secondary)] hover:bg-white/5 hover:text-white">
                  Dashboard
                </Link>
                {isAdmin && (
                  <Link href="/admin" className="block px-3 py-2 rounded-[var(--radius-md)] text-sm font-medium text-[var(--color-text-secondary)] hover:bg-white/5 hover:text-white">
                    Admin
                  </Link>
                )}
                <Link href="/profile" className="block px-3 py-2 rounded-[var(--radius-md)] text-sm font-medium text-[var(--color-text-secondary)] hover:bg-white/5 hover:text-white">
                  Profile
                </Link>
                <button onClick={handleSignOut} className="w-full text-left px-3 py-2 rounded-[var(--radius-md)] text-sm font-medium text-[var(--color-error)] hover:bg-white/5">
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className="block px-3 py-2 rounded-[var(--radius-md)] text-sm font-medium text-[var(--color-text-secondary)] hover:bg-white/5 hover:text-white">
                  Sign In
                </Link>
                <Link href="/subscribe" className="block px-3 py-2 rounded-[var(--radius-md)] text-sm font-medium text-[var(--color-gold)] hover:bg-white/5">
                  Subscribe
                </Link>
              </>
            )}
          </div>
        )}
      </div>
    </nav>
  );
}
