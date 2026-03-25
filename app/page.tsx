// =============================================================================
// Homepage — Emotion-driven landing, NOT a traditional golf site
// =============================================================================
// PRD §12: "Design must be emotion-driven — leading with charitable impact."
// Sections: Hero → How It Works → Draw Mechanics → Charity Spotlight → CTA
// =============================================================================

import Link from 'next/link';

export default function HomePage() {
  return (
    <>
      {/* ─── Hero Section ──────────────────────────────────────────────── */}
      <section className="relative pt-32 pb-20 sm:pt-40 sm:pb-28 px-4 overflow-hidden">
        {/* Background glow effects */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-gradient-to-r from-[var(--color-gold-glow)] to-transparent rounded-full blur-[120px] opacity-30 pointer-events-none" />
        
        <div className="max-w-5xl mx-auto text-center relative z-10">
          <div className="animate-fade-in-up">
            <span className="inline-flex items-center gap-2 border border-[var(--color-border)] bg-[var(--color-charcoal)]/50 backdrop-blur-md rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-[var(--color-text-secondary)] mb-8">
              <span className="w-2 h-2 rounded-full bg-[var(--color-chartreuse)] shadow-[0_0_10px_rgba(204,255,0,0.5)]" />
              Over 10% of every subscription goes to charity
            </span>
          </div>

          <h1 className="font-monument text-5xl sm:text-7xl md:text-8xl mb-8 animate-fade-in-up delay-100 leading-none">
            PLAY.<br />
            WIN.<br />
            <span className="gradient-text-gold">GIVE.</span>
          </h1>

          <p className="text-lg sm:text-xl text-[var(--color-text-secondary)] max-w-2xl mx-auto mb-12 animate-fade-in-up delay-200 leading-relaxed font-light">
            Submit your Stableford scores, enter our premium monthly draws, and seamlessly
            support the causes you care about. Built for purpose, not par.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center animate-fade-in-up delay-300">
            <Link href="/subscribe" className="btn-primary !py-4 !px-10 !text-sm">
              Become a Member
            </Link>
            <Link href="/charities" className="btn-ghost !py-4 !px-10 !text-sm">
              Discover Causes
            </Link>
          </div>
        </div>
      </section>

      {/* ─── Stats Ticker ──────────────────────────────────────────────── */}
      <section className="bg-[var(--color-charcoal)] border-y border-[var(--color-border)]">
        <div className="max-w-6xl mx-auto px-4 py-10">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {[
              { value: '£50K+', label: 'Current Prize Pool' },
              { value: '10%', label: 'Min. Charity Pledge' },
              { value: '3', label: 'Reward Tiers' },
              { value: '45', label: 'Max Stableford' },
            ].map((stat, i) => (
              <div key={i} className={`text-center animate-fade-in-up delay-${(i + 1) * 100}`}>
                <div className="font-monument text-3xl sm:text-4xl gradient-text-gold mb-2">{stat.value}</div>
                <div className="text-xs font-semibold tracking-widest uppercase text-[var(--color-text-tertiary)]">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── How It Works ──────────────────────────────────────────────── */}
      <section className="py-24 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="font-monument text-3xl sm:text-4xl mb-4">
              THE <span className="gradient-text-gold">MECHANICS</span>
            </h2>
            <p className="text-[var(--color-text-secondary)] max-w-lg mx-auto font-light">
              An elegant system designed to reward consistency and maximize impact.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Step 1 */}
            <div className="card-glass p-8 animate-fade-in-up delay-100">
              <div className="text-4xl mb-6 opacity-80">01</div>
              <h3 className="font-monument text-xl mb-3">Record Your Performance</h3>
              <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
                Log up to 5 Stableford scores (1–45). Your portfolio maintains heavily curated,
                rolling 5-score history. Newest entries gracefully replace the oldest.
              </p>
            </div>

            {/* Step 2 */}
            <div className="card-glass p-8 animate-fade-in-up delay-200">
              <div className="text-4xl mb-6 opacity-80">02</div>
              <h3 className="font-monument text-xl mb-3">The Monthly Vault</h3>
              <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
                Five signature numbers are drawn at the end of every month. Match 3, 4,
                or all 5 to unlock tiered rewards. The jackpot rolls infinitely.
              </p>
            </div>

            {/* Step 3 */}
            <div className="card-glass p-8 animate-fade-in-up delay-300">
              <div className="text-4xl mb-6 opacity-80">03</div>
              <h3 className="font-monument text-xl mb-3">Distribute Impact</h3>
              <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
                Allocate a minimum of 10% of your membership directly to our verified charity directory.
                You retain complete control over your philanthropic footprint.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Draw Mechanics ────────────────────────────────────────────── */}
      <section className="py-24 px-4 bg-[var(--color-charcoal)] relative">
        <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-[var(--color-border)] to-transparent" />
        <div className="absolute bottom-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-[var(--color-border)] to-transparent" />
        
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="font-monument text-3xl sm:text-4xl mb-4">
              THE <span className="gradient-text-gold">RESERVE</span>
            </h2>
            <p className="text-[var(--color-text-secondary)] max-w-lg mx-auto font-light">
              Structured payouts for elite performance. The pinnacle tier rolls over,
              creating unprecedented value density.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* 5-Match */}
            <div className="card-static p-8 text-center relative overflow-hidden animate-fade-in-up delay-100 border-t-2 !border-[var(--color-gold)]">
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-32 bg-[var(--color-gold-glow)] rounded-full blur-[50px] pointer-events-none" />
              <h3 className="font-monument text-lg mb-2 pt-2">V MATCH</h3>
              <div className="text-5xl font-monument gradient-text-gold mb-3">40%</div>
              <p className="text-xs text-[var(--color-text-secondary)] uppercase tracking-widest mb-6">Of The Vault</p>
              <span className="badge badge-gold">Jackpot · Rolls Over</span>
            </div>

            {/* 4-Match */}
            <div className="card-static p-8 text-center relative overflow-hidden animate-fade-in-up delay-200 border-t-2 !border-[var(--color-text-secondary)]">
              <h3 className="font-monument text-lg mb-2 pt-2">IV MATCH</h3>
              <div className="text-5xl font-monument text-[var(--color-text)] mb-3 opacity-90">35%</div>
              <p className="text-xs text-[var(--color-text-secondary)] uppercase tracking-widest mb-6">Of The Vault</p>
              <span className="badge badge-info !bg-white/5 !text-white !border-white/10">Split Equally</span>
            </div>

            {/* 3-Match */}
            <div className="card-static p-8 text-center relative overflow-hidden animate-fade-in-up delay-300 border-t-2 !border-[var(--color-text-tertiary)]">
              <h3 className="font-monument text-lg mb-2 pt-2">III MATCH</h3>
              <div className="text-5xl font-monument text-[var(--color-text-secondary)] mb-3">25%</div>
              <p className="text-xs text-[var(--color-text-secondary)] uppercase tracking-widest mb-6">Of The Vault</p>
              <span className="badge badge-info !bg-white/5 !text-white !border-white/10">Split Equally</span>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Charity Impact ────────────────────────────────────────────── */}
      <section className="py-24 px-4 overflow-hidden relative">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-16 items-center">
            <div className="animate-slide-left z-10">
              <h2 className="font-monument text-3xl sm:text-4xl mb-6">
                PHILANTHROPY <br />
                <span className="gradient-text-gold">BY DESIGN</span>
              </h2>
              <p className="text-[var(--color-text-secondary)] leading-relaxed mb-8 font-light text-lg">
                The architecture of generosity is built into our core loop. Every subscriber 
                automatically allocates a portion of their membership to verified causes. 
                You direct the flow of capital.
              </p>
              <ul className="space-y-4 mb-10">
                {[
                  'Access our curated directory of verified charities',
                  'Calibrate your allocation (Minimum 10%, Maximum 100%)',
                  'Seamless fractional distribution of wealth',
                  'Complete transparency via your personal dashboard',
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-4 text-sm text-[var(--color-text-secondary)]">
                    <span className="text-[var(--color-chartreuse)] mt-0.5 text-xs opacity-80">▣</span>
                    {item}
                  </li>
                ))}
              </ul>
              <Link href="/charities" className="btn-ghost">
                View Directory
              </Link>
            </div>

            {/* Visual card */}
            <div className="animate-slide-right relative">
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-[var(--color-emerald-glow)] rounded-full blur-[80px] pointer-events-none" />
              
              <div className="card-glass p-8 relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-32 h-32 bg-[var(--color-emerald-glow)] blur-[50px] opacity-20 group-hover:opacity-40 transition-opacity" />
                <div className="relative z-10">
                  <h3 className="font-monument text-xl mb-4 text-white">Charitable Origin</h3>
                  <p className="text-[var(--color-text-secondary)] font-light leading-relaxed mb-6">
                    Directly funding foundational programs through compounding communal leverage.
                  </p>
                  <div className="grid grid-cols-3 gap-6 pt-6 border-t border-[var(--color-border)]">
                    <div>
                      <div className="font-monument text-2xl text-[var(--color-emerald)]">10%</div>
                      <div className="text-[10px] uppercase tracking-widest text-[var(--color-text-tertiary)] mt-1">Floor</div>
                    </div>
                    <div>
                      <div className="font-monument text-2xl text-[var(--color-emerald)]">100%</div>
                      <div className="text-[10px] uppercase tracking-widest text-[var(--color-text-tertiary)] mt-1">Ceiling</div>
                    </div>
                    <div>
                      <div className="font-monument text-2xl text-[var(--color-gold)]">YOU</div>
                      <div className="text-[10px] uppercase tracking-widest text-[var(--color-text-tertiary)] mt-1">Direct</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Final CTA ─────────────────────────────────────────────────── */}
      <section className="py-24 px-4 relative overflow-hidden">
        {/* Background glow effects */}
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[600px] h-[400px] bg-gradient-to-t from-[var(--color-gold-glow)] to-transparent rounded-full blur-[100px] opacity-20 pointer-events-none" />
        
        <div className="max-w-3xl mx-auto text-center relative z-10">
          <h2 className="font-monument text-4xl sm:text-5xl mb-6 animate-fade-in-up">
            ELEVATE YOUR GAME.
          </h2>
          <p className="text-lg text-[var(--color-text-secondary)] mb-10 animate-fade-in-up delay-100 font-light">
            Secure your allocation today and integrate philanthropic velocity 
            into your lifestyle portfolio.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center animate-fade-in-up delay-200">
            <Link href="/subscribe" className="btn-primary !px-12 !py-4">
              Enter Platform — £9.99/MO
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
