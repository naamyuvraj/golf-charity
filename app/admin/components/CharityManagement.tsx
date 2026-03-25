// =============================================================================
// CharityManagement — Admin CRUD for charities (PRD §11)
// =============================================================================

'use client';

import { useState, useTransition } from 'react';
import {
  addCharityAction,
  updateCharityAction,
  deleteCharityAction,
} from '../actions';

interface Charity {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  website_url: string | null;
  country_code: string;
  is_active: boolean;
}

interface CharityManagementProps {
  initialCharities: Charity[];
}

export default function CharityManagement({ initialCharities }: CharityManagementProps) {
  const [charities, setCharities] = useState<Charity[]>(initialCharities);
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  function handleAdd(formData: FormData) {
    setMessage(null);
    startTransition(async () => {
      const result = await addCharityAction(formData) as any;
      if (result.success) {
        setCharities((prev) => [...prev, result.charity]);
        setMessage('Charity added.');
        setShowForm(false);
      } else {
        setMessage(result.error ?? 'Failed to add.');
      }
    });
  }

  function handleDelete(charityId: string) {
    if (!confirm('Delete this charity?')) return;
    setMessage(null);
    startTransition(async () => {
      const result = await deleteCharityAction(charityId);
      if (result.success) {
        setCharities((prev) => prev.filter((c) => c.id !== charityId));
        setMessage('Charity deleted.');
      } else {
        setMessage(result.error ?? 'Failed to delete.');
      }
    });
  }

  return (
    <div className="card-static p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold">Charity Management</h2>
        <button
          onClick={() => setShowForm(!showForm)}
          className="btn-primary !py-1.5 !px-4 !text-xs"
        >
          {showForm ? 'Cancel' : '+ Add Charity'}
        </button>
      </div>

      {message && (
        <div className="alert alert-success mb-3">
          <span>✓</span><span>{message}</span>
        </div>
      )}

      {/* Add/Edit Form */}
      {showForm && (
        <form action={handleAdd} className="space-y-3 p-4 rounded-lg bg-[var(--color-bg)] border border-[var(--color-border-subtle)] mb-4 animate-fade-in">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1 text-[var(--color-text-secondary)]">Name *</label>
              <input name="name" required className="input" placeholder="Charity name" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1 text-[var(--color-text-secondary)]">Category</label>
              <select name="category" className="input">
                <option value="">Select category</option>
                <option value="sports">Sports</option>
                <option value="health">Health</option>
                <option value="education">Education</option>
                <option value="environment">Environment</option>
                <option value="community">Community</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1 text-[var(--color-text-secondary)]">Description</label>
            <textarea name="description" rows={2} className="input" placeholder="About this charity…" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1 text-[var(--color-text-secondary)]">Website URL</label>
              <input name="websiteUrl" type="url" className="input" placeholder="https://…" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1 text-[var(--color-text-secondary)]">Country Code</label>
              <input name="countryCode" className="input" defaultValue="GB" placeholder="GB" maxLength={2} />
            </div>
          </div>
          <button type="submit" disabled={isPending} className="btn-primary !rounded-xl w-full">
            {isPending ? 'Adding…' : 'Add Charity'}
          </button>
        </form>
      )}

      {/* Charities list */}
      <div className="space-y-2">
        {charities.map((charity) => (
          <div
            key={charity.id}
            className="flex items-center justify-between p-3 rounded-lg bg-[var(--color-bg)] border border-[var(--color-border-subtle)] group"
          >
            <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[var(--color-emerald-glow)] border border-[var(--color-emerald)]/20 flex items-center justify-center text-lg shadow-[0_0_15px_rgba(16,185,129,0.2)]">
                      ◇
                    </div>
              <div>
                <div className="font-medium text-sm">{charity.name}</div>
                <div className="text-xs text-[var(--color-text-tertiary)]">
                  {charity.category || 'Uncategorized'} · {charity.country_code}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className={`badge ${charity.is_active ? 'badge-success' : 'badge-error'} !text-[10px]`}>
                {charity.is_active ? 'Active' : 'Inactive'}
              </span>
              <button
                onClick={() => handleDelete(charity.id)}
                disabled={isPending}
                className="text-xs text-[var(--color-error)] opacity-0 group-hover:opacity-100 transition-opacity"
              >
                ✕
              </button>
            </div>
          </div>
        ))}
      </div>

      {charities.length === 0 && (
        <p className="text-center py-6 text-sm text-[var(--color-text-secondary)]">No charities yet.</p>
      )}
    </div>
  );
}
