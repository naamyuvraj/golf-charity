import { requireAuthentication } from '@/lib/auth/guards';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import ProfileForm from './components/ProfileForm';

export default async function ProfilePage() {
  const { profile } = await requireAuthentication();
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  return (
    <main className="max-w-3xl mx-auto px-4 py-12">
      <div className="mb-10 animate-fade-in-up">
        <h1 className="font-monument text-4xl mb-2 text-white">ALLOCATION ENTITY</h1>
        <p className="text-[var(--color-text-secondary)] font-light">
          Manage your account identity and origin details.
        </p>
      </div>

      <div className="card-glass p-8 animate-fade-in-up delay-100">
        <ProfileForm initialProfile={profile} email={user?.email || ''} />
      </div>
    </main>
  );
}
