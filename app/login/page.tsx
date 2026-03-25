// =============================================================================
// Login Page — Redesigned with design system
// =============================================================================

'use client';

import { Suspense, useState, useTransition } from 'react';
import { useSearchParams } from 'next/navigation';
import { createBrowserClient } from '@supabase/ssr';
import Link from 'next/link';

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="shimmer h-96 w-full max-w-md rounded-xl" /></div>}>
      <LoginPageInner />
    </Suspense>
  );
}

function LoginPageInner() {
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get('redirectTo') ?? '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  function handleLogin() {
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (authError) {
        setError(authError.message);
      } else {
        window.location.href = redirectTo;
      }
    });
  }

  function handleSignUp() {
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const { error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName || undefined },
        },
      });

      if (authError) {
        setError(authError.message);
      } else {
        setSuccess('Account created! Check your email for a confirmation link.');
      }
    });
  }

  return (
    <main className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md animate-scale-in">
        {/* Header */}
        <div className="text-center mb-10">
          <h1 className="font-monument text-3xl mb-2">
            {mode === 'signin' ? 'AUTHORIZE' : 'INITIALIZE'}
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)] tracking-wide font-light">
            {mode === 'signin'
              ? 'Securely access your allocation.'
              : 'Join an exclusive community of philanthropic members.'}
          </p>
        </div>

        {/* Card */}
        <div className="card-glass p-8 sm:p-10">
          {/* Error/Success alerts */}
          {error && (
            <div className="alert alert-error mb-4">
              <span>⚠</span>
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="alert alert-success mb-4">
              <span>✓</span>
              <span>{success}</span>
            </div>
          )}

          {/* Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              mode === 'signin' ? handleLogin() : handleSignUp();
            }}
            className="space-y-4"
          >
            {/* Full name (signup only) */}
            {mode === 'signup' && (
              <div className="animate-fade-in">
                <label htmlFor="fullName" className="block text-sm font-medium mb-1.5">
                  Full Name
                </label>
                <input
                  id="fullName"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="John Smith"
                  className="input"
                />
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-sm font-medium mb-1.5">
                Email Address
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="input"
                required
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium mb-1.5">
                Password
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="input"
                required
                minLength={6}
              />
            </div>

            {/* Submit button */}
            <div className="pt-4">
              <button
                type="submit"
                disabled={isPending}
                className="btn-primary w-full"
              >
                {isPending
                  ? mode === 'signin'
                    ? 'Processing…'
                    : 'Initializing…'
                  : mode === 'signin'
                  ? 'Access Platform'
                  : 'Submit Application'}
              </button>
            </div>
          </form>

          {/* Toggle mode */}
          <div className="divider my-6" />

          <p className="text-center text-sm text-[var(--color-text-secondary)]">
            {mode === 'signin' ? (
              <>
                Don&apos;t have an account?{' '}
                <button
                  onClick={() => {
                    setMode('signup');
                    setError(null);
                    setSuccess(null);
                  }}
                  className="text-[var(--color-gold)] font-medium hover:text-white transition-colors"
                >
                  Apply now.
                </button>
              </>
            ) : (
              <>
                Already secure?{' '}
                <button
                  onClick={() => {
                    setMode('signin');
                    setError(null);
                    setSuccess(null);
                  }}
                  className="text-[var(--color-gold)] font-medium hover:text-white transition-colors"
                >
                  Access interface.
                </button>
              </>
            )}
          </p>
        </div>

        {/* Back to home */}
        <p className="text-center text-xs text-[var(--color-text-tertiary)] mt-4">
          <Link href="/" className="hover:text-[var(--color-text-secondary)]">
            ← Back to GolfCharity
          </Link>
        </p>
      </div>
    </main>
  );
}
