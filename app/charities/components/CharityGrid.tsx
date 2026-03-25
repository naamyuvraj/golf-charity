// =============================================================================
// CharityGrid — Client component for search/filter/select charities
// =============================================================================

'use client';

import { useState, useTransition } from 'react';
import { createBrowserClient } from '@supabase/ssr';
import Link from 'next/link';

interface Charity {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  website_url: string | null;
  country_code: string;
  is_active: boolean;
}

interface CharityGridProps {
  initialCharities: Charity[];
  categories: string[];
}

export default function CharityGrid({ initialCharities, categories }: CharityGridProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Client-side filtering
  const filtered = initialCharities.filter((c) => {
    const matchesSearch =
      !search ||
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      (c.description?.toLowerCase().includes(search.toLowerCase()));
    const matchesCategory = !selectedCategory || c.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  async function handleSelectCharity(charityId: string) {
    setMessage(null);
    startTransition(async () => {
      const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
      );

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setMessage('Please sign in to select a charity.');
        return;
      }

      // Deactivate existing selections
      await supabase
        .from('user_charity_selections')
        .update({ is_primary: false })
        .eq('user_id', user.id);

      // Upsert new selection
      const { error } = await supabase
        .from('user_charity_selections')
        .upsert(
          {
            user_id: user.id,
            charity_id: charityId,
            donation_pct: 10,
            is_primary: true,
          },
          { onConflict: 'user_id,charity_id' }
        );

      if (error) {
        setMessage(`Error: ${error.message}`);
      } else {
        setMessage('Charity selected! Visit your dashboard to adjust donation %.');
      }
    });
  }

  return (
    <div>
      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-3 mb-8 animate-fade-in-up delay-100">
        <div className="flex-1">
          <input
            type="text"
            placeholder="Search charities…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input"
          />
        </div>
        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="input !w-auto"
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat.charAt(0).toUpperCase() + cat.slice(1)}
            </option>
          ))}
        </select>
      </div>

      {/* Feedback */}
      {message && (
        <div className="alert alert-success mb-6 animate-fade-in">
          <span>✓</span><span>{message}</span>
        </div>
      )}

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-[var(--color-text-secondary)] font-light">
            No causes found. Try refining your parameters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((charity, i) => (
            <div
              key={charity.id}
              className={`card-glass p-6 flex flex-col animate-fade-in-up delay-${Math.min((i % 6) * 100 + 100, 600)}`}
            >
              {/* Icon + Category */}
              <div className="flex items-center justify-between mb-4">
                      <div className="w-10 h-10 rounded-full bg-[var(--color-emerald-glow)] border border-[var(--color-emerald)]/20 flex items-center justify-center text-base font-monument text-[var(--color-emerald)] leading-none shadow-[0_0_15px_rgba(16,185,129,0.2)]">
                        ◇
                      </div>
                {charity.category && (
                  <span className="badge badge-success !bg-white/5 !text-[var(--color-text-secondary)] !border-white/10 !text-[10px] uppercase tracking-widest">
                    {charity.category}
                  </span>
                )}
              </div>

              {/* Name & Description */}
              <h3 className="font-monument text-lg mb-2 text-white">{charity.name}</h3>
              <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed mb-6 font-light flex-1 line-clamp-3">
                {charity.description ?? 'Supporting communities through dedicated impact programs.'}
              </p>

              {/* Country */}
              <div className="flex items-center justify-between mb-6 pt-4 border-t border-[var(--color-border)]">
                <span className="text-xs font-semibold tracking-wider uppercase text-[var(--color-text-tertiary)]" suppressHydrationWarning>
                  Loc: {charity.country_code}
                </span>
                {charity.website_url && (
                  <a
                    href={charity.website_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-semibold tracking-wider uppercase text-[var(--color-gold)] hover:text-white transition-colors"
                  >
                    Site ↗
                  </a>
                )}
              </div>

              {/* Select button */}
              <button
                onClick={() => handleSelectCharity(charity.id)}
                disabled={isPending}
                className="btn-ghost w-full hover:!border-[var(--color-gold)] hover:!text-[var(--color-gold)]"
              >
                {isPending ? 'Processing…' : 'Allocate Context'}
              </button>
            </div>
          ))}
        </div>
      )}

      <p className="text-center text-xs text-[var(--color-text-tertiary)] mt-8">
        {filtered.length} charit{filtered.length === 1 ? 'y' : 'ies'} available
      </p>
    </div>
  );
}
