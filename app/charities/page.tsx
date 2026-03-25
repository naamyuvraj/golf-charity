// =============================================================================
// Charities Directory Page — PRD §08
// =============================================================================
// Public page: search + filter charities, view profiles, select charity.
// =============================================================================

import { createSupabaseServerClient } from '@/lib/supabase/server';
import Link from 'next/link';
import CharityGrid from './components/CharityGrid';

export const metadata = {
  title: 'Charity Directory — GolfCharity',
  description: 'Browse and support charities through the GolfCharity platform.',
};

export default async function CharitiesPage() {
  const supabase = await createSupabaseServerClient();

  // Fetch all active charities
  const { data: charities } = await supabase
    .from('charities')
    .select('*')
    .eq('is_active', true)
    .order('name');

  // Get unique categories for filter
  const categories = [...new Set((charities ?? []).map((c: any) => c.category).filter(Boolean))];

  return (
    <main className="max-w-5xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="text-center mb-16 animate-fade-in-up">
        <span className="inline-flex items-center gap-2 border border-[var(--color-border)] bg-[var(--color-charcoal)]/50 backdrop-blur-md rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-[var(--color-text-secondary)] mb-6">
          <span className="w-2 h-2 rounded-full bg-[var(--color-emerald)] shadow-[0_0_10px_rgba(16,185,129,0.5)]" />
          Make a Difference
        </span>
        <h1 className="font-monument text-4xl sm:text-5xl mb-4">
          CHARITY <span className="gradient-text-gold">DIRECTORY</span>
        </h1>
        <p className="text-[var(--color-text-secondary)] max-w-lg mx-auto font-light leading-relaxed">
          Browse verified causes and allocate your philanthropic distribution.
          Minimum 10% allocation — maximum 100%.
        </p>
      </div>

      {/* Client-side grid with search/filter */}
      <CharityGrid
        initialCharities={charities ?? []}
        categories={categories as string[]}
      />
    </main>
  );
}
