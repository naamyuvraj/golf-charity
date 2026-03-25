// =============================================================================
// Footer — Global Footer Component
// =============================================================================

import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="border-t border-[var(--color-border)] bg-[var(--color-obsidian)] relative overflow-hidden">
      {/* Subtle top glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[1px] bg-gradient-to-r from-transparent via-[var(--color-gold-glow)] to-transparent" />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="md:col-span-2">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-sm bg-[var(--color-gold)] shadow-[0_0_10px_rgba(212,175,55,0.4)] rotate-45" />
              <span className="font-monument text-lg tracking-tight gradient-text-gold">
                GolfCharity
              </span>
            </div>
            <p className="text-sm text-[var(--color-text-secondary)] max-w-sm leading-relaxed">
              Play golf, win prizes, and make a difference. Every subscription
              supports charities and funds monthly prize draws.
            </p>
          </div>

          {/* Platform */}
          <div>
            <h4 className="font-semibold text-sm mb-3 uppercase tracking-wider text-[var(--color-text-tertiary)]">
              Platform
            </h4>
            <ul className="space-y-2">
              <li>
                <Link href="/subscribe" className="text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-gold)] transition-colors">
                  Subscribe
                </Link>
              </li>
              <li>
                <Link href="/charities" className="text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-gold)] transition-colors">
                  Charities
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-gold)] transition-colors">
                  Dashboard
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h4 className="font-semibold text-sm mb-3 uppercase tracking-wider text-[var(--color-text-tertiary)]">
              Info
            </h4>
            <ul className="space-y-2">
              <li>
                <span className="text-sm text-[var(--color-text-secondary)]">
                  Monthly: £9.99
                </span>
              </li>
              <li>
                <span className="text-sm text-[var(--color-text-secondary)]">
                  Yearly: £89.99
                </span>
              </li>
              <li>
                <span className="text-sm text-[var(--color-text-secondary)]">
                  Min charity: 10%
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div className="divider mt-8 mb-6" />

        <div className="flex flex-col sm:flex-row justify-between items-center gap-2">
          <p className="text-xs text-[var(--color-text-tertiary)]">
            © {new Date().getFullYear()} GolfCharity Platform. All rights reserved.
          </p>
          <p className="text-xs text-[var(--color-text-tertiary)]">
            Payments via Stripe · Cancel anytime
          </p>
        </div>
      </div>
    </footer>
  );
}
