'use client';

import { useState } from 'react';
import type { UserProfile } from '@/lib/types/database';
import { updateProfile } from '../actions';

interface ProfileFormProps {
  initialProfile: UserProfile;
  email: string;
}

export default function ProfileForm({ initialProfile, email }: ProfileFormProps) {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setSuccess('');
    setErrorMsg('');

    const formData = new FormData(event.currentTarget);

    try {
      await updateProfile(formData);
      setSuccess('Entity identity updated successfully.');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update identity.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {errorMsg && (
        <div className="p-4 bg-red-500/10 border border-red-500/50 rounded-lg text-red-400 text-sm">
          {errorMsg}
        </div>
      )}
      
      {success && (
        <div className="p-4 bg-[var(--color-emerald)]/10 border border-[var(--color-emerald)]/50 rounded-lg text-[var(--color-emerald)] text-sm animate-fade-in">
          {success}
        </div>
      )}

      {/* Read Only Email */}
      <div>
        <label className="block text-xs font-semibold tracking-wider uppercase text-[var(--color-text-secondary)] mb-2">
          Authorized Identifier (Email)
        </label>
        <input
          type="email"
          disabled
          value={email}
          className="w-full bg-black/20 border border-[var(--color-border)] rounded-lg px-4 py-3 text-white opacity-50 cursor-not-allowed"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label htmlFor="full_name" className="block text-xs font-semibold tracking-wider uppercase text-[var(--color-text-secondary)] mb-2">
            Full Name
          </label>
          <input
            id="full_name"
            name="full_name"
            type="text"
            defaultValue={initialProfile.full_name || ''}
            className="w-full bg-black/30 border border-[var(--color-border)] rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[var(--color-gold)] transition-colors"
            placeholder="Entity full name"
          />
        </div>

        <div>
          <label htmlFor="display_name" className="block text-xs font-semibold tracking-wider uppercase text-[var(--color-text-secondary)] mb-2">
            Display Name
          </label>
          <input
            id="display_name"
            name="display_name"
            type="text"
            defaultValue={initialProfile.display_name || ''}
            className="w-full bg-black/30 border border-[var(--color-border)] rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[var(--color-gold)] transition-colors"
            placeholder="Public alias"
          />
        </div>
      </div>

      <div>
        <label htmlFor="country_code" className="block text-xs font-semibold tracking-wider uppercase text-[var(--color-text-secondary)] mb-2">
          Origin (Country Code)
        </label>
        <input
          id="country_code"
          name="country_code"
          type="text"
          maxLength={2}
          defaultValue={initialProfile.country_code || 'GB'}
          className="w-full md:w-1/2 bg-black/30 border border-[var(--color-border)] rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[var(--color-gold)] transition-colors uppercase"
          placeholder="GB, US, etc."
          pattern="[A-Za-z]{2}"
          title="Two-letter ISO 3166-1 country code"
          required
        />
        <p className="text-[10px] text-[var(--color-text-tertiary)] mt-2 uppercase tracking-wider">
          Affects philanthropic allocation matching mechanisms.
        </p>
      </div>

      <div className="pt-6 border-t border-[var(--color-border)] flex justify-end">
        <button
          type="submit"
          disabled={loading}
          className="btn-primary"
        >
          {loading ? 'Committing...' : 'Commit Changes ↗'}
        </button>
      </div>
    </form>
  );
}
