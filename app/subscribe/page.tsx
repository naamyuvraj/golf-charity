// =============================================================================
// Subscribe Page — Redesigned with emotion-driven design
// =============================================================================
// Shown when subscription is inactive/expired, or as a direct CTA.
// PRD §04: Monthly and Yearly plans, prominent and persuasive.
// =============================================================================

'use client';

import { Suspense, useState, useTransition } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';

export default function SubscribePage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="shimmer h-96 w-full max-w-4xl rounded-xl" /></div>}>
      <SubscribePageInner />
    </Suspense>
  );
}

function SubscribePageInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const reason = searchParams.get('reason');
  const checkoutStatus = searchParams.get('checkout');

  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [demoMessage, setDemoMessage] = useState<string | null>(null);

  async function handleSubscribe(plan: 'monthly' | 'yearly') {
    setError(null);
    setDemoMessage(null);

    startTransition(async () => {
      try {
        const res = await fetch('/api/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ plan }),
        });

        const data = await res.json();

        if (data.demo) {
          // Stripe not configured — show helpful message
          setDemoMessage(
            'Stripe is not configured yet. To enable real payments, add your Stripe API keys to .env.local. For now, subscriptions can be created manually via the Supabase admin panel.'
          );
          return;
        }

        if (!res.ok) {
          if (res.status === 401) {
            // Not logged in — redirect to login
            router.push('/login?redirectTo=/subscribe');
            return;
          }
          setError(data.error || 'Something went wrong.');
          return;
        }

        if (data.url) {
          window.location.href = data.url;
        }
      } catch (err) {
        setError('Network error. Please try again.');
      }
    });
  }

  return (
    <main className="min-h-[calc(100vh-4rem)] px-4 py-12">
      <div className="max-w-4xl mx-auto">

        {/* Warning banner for redirected users */}
        {reason === 'inactive' && (
          <div className="alert alert-warning mb-8 max-w-lg mx-auto animate-fade-in">
            <span>⚠</span>
            <span>Your subscription is inactive or has expired. Subscribe to continue.</span>
          </div>
        )}

        {/* Checkout status messages */}
        {checkoutStatus === 'canceled' && (
          <div className="alert alert-warning mb-8 max-w-lg mx-auto animate-fade-in">
            <span>⚠</span>
            <span>Checkout was canceled. You can try again anytime.</span>
          </div>
        )}

        {/* Error/Demo alerts */}
        {error && (
          <div className="alert alert-error mb-8 max-w-lg mx-auto animate-fade-in">
            <span>⚠</span>
            <span>{error}</span>
          </div>
        )}
        {demoMessage && (
          <div className="alert alert-info mb-8 max-w-lg mx-auto animate-fade-in">
            <span>ℹ</span>
            <span>{demoMessage}</span>
          </div>
        )}

        {/* Header */}
        <div className="text-center mb-16 animate-fade-in-up">
          <h1 className="font-monument text-4xl sm:text-5xl mb-4">
            CHOOSE YOUR <span className="gradient-text-gold">ALLOCATION</span>
          </h1>
          <p className="text-[var(--color-text-secondary)] max-w-lg mx-auto font-light">
            Secure your portfolio. Enable performance tracking, priority draw entry,
            and philanthropic distribution.
          </p>
        </div>

        {/* Plan Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl mx-auto mb-12">

          {/* Monthly Plan */}
          <div className="card-glass p-8 sm:p-10 animate-fade-in-up delay-100 flex flex-col">
            <div className="mb-8">
              <h3 className="font-monument text-2xl mb-2">STANDARD</h3>
              <p className="text-sm text-[var(--color-text-secondary)] font-light">
                Month-to-month flexibility.
              </p>
            </div>

            <div className="mb-8">
              <span className="font-monument text-5xl">£9.99</span>
              <span className="text-[var(--color-text-tertiary)] ml-1 uppercase text-sm tracking-wider">/ Mo</span>
            </div>

            <ul className="space-y-4 mb-10 flex-1">
              {[
                'Score tracking (5 FIFO scores)',
                'Standard draw entry',
                'Curated charity directory',
                'Variable donation allocation',
                'Performance dashboard',
              ].map((feature, i) => (
                <li key={i} className="flex items-start gap-3 text-sm text-[var(--color-text-secondary)]">
                  <span className="text-[var(--color-text-tertiary)] mt-0.5 text-xs opacity-80">▣</span>
                  {feature}
                </li>
              ))}
            </ul>

            <button
              onClick={() => handleSubscribe('monthly')}
              disabled={isPending}
              className="btn-ghost w-full"
            >
              {isPending ? 'Processing…' : 'Initialize Standard'}
            </button>
          </div>

          {/* Yearly Plan */}
          <div className="card-glass p-8 sm:p-10 relative border-2 border-[var(--color-gold)]/50 shadow-[0_0_30px_rgba(212,175,55,0.15)] animate-fade-in-up delay-200 flex flex-col">
            {/* Best value badge */}
            <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-gradient-to-r from-[var(--color-gold)] to-[#AA8C2C] text-black text-[10px] font-bold uppercase tracking-widest px-4 py-1.5 rounded-full shadow-lg border border-[#F3E7E9]/20">
              Optimal Allocation
            </span>

            <div className="mb-8 mt-2">
              <h3 className="font-monument text-2xl mb-2 gradient-text-gold">PREMIUM</h3>
              <p className="text-sm text-[var(--color-text-secondary)] font-light">
                Annual commitment. Highest value.
              </p>
            </div>

            <div className="mb-2">
              <span className="font-monument text-5xl">£89.99</span>
              <span className="text-[var(--color-text-tertiary)] ml-1 uppercase text-sm tracking-wider">/ Yr</span>
            </div>
            <p className="text-sm text-[var(--color-gold)] font-medium mb-8">
              Equivalent to £7.50 / Mo
            </p>

            <ul className="space-y-4 mb-10 flex-1">
              {[
                'Complete Standard feature set',
                'Annual fee efficiency (~25% saved)',
                'Priority member support',
                'Beta access to platform features',
                'End-of-year impact statement',
              ].map((feature, i) => (
                <li key={i} className="flex items-start gap-3 text-sm text-[var(--color-text-secondary)]">
                  <span className="text-[var(--color-gold)] mt-0.5 text-xs opacity-80">▣</span>
                  {feature}
                </li>
              ))}
            </ul>

            <button
              onClick={() => handleSubscribe('yearly')}
              disabled={isPending}
              className="btn-primary w-full"
            >
              {isPending ? 'Processing…' : 'Secure Premium'}
            </button>
          </div>
        </div>

        {/* Features grid */}
        <div className="max-w-2xl mx-auto animate-fade-in-up delay-300">
          <h3 className="text-center font-bold text-lg mb-6">
            What&apos;s included in every plan
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { icon: '🏌️', title: 'Score Tracking', desc: 'Up to 5 Stableford scores with FIFO management' },
              { icon: '◇', title: 'Vault Access', desc: 'Secure entry into algorithms governing the monthly reward indices' },
              { icon: '◇', title: 'Philanthropic Impact', desc: 'Dictate destination vectors for allocated funds dynamically' },
              { icon: '◇', title: 'Performance Tracking', desc: 'Log historical yields and stableford performance inputs' },
              { icon: '📊', title: 'Dashboard', desc: 'Track scores, winnings, and participation history' },
              { icon: '🔒', title: 'Secure', desc: 'Stripe payments, encrypted auth, and data protection' },
            ].map((item, i) => (
              <div key={i} className="flex items-start gap-3 p-3 rounded-lg">
                <span className="text-xl">{item.icon}</span>
                <div>
                  <h4 className="text-sm font-semibold">{item.title}</h4>
                  <p className="text-xs text-[var(--color-text-secondary)]">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer note */}
        <p className="text-center text-xs text-[var(--color-text-tertiary)] mt-12 uppercase tracking-wide">
          Subscriptions managed securely via Stripe. Cancel anytime.{' '}
          <Link href="/login" className="text-[var(--color-gold)] hover:text-white transition-colors ml-2">
            Already registered? Authorize →
          </Link>
        </p>
      </div>
    </main>
  );
}
