'use server';

import { createSupabaseServerClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

export async function updateProfile(formData: FormData) {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('Authorization required.');
  }

  const fullName = formData.get('full_name') as string;
  const displayName = formData.get('display_name') as string;
  const countryCode = (formData.get('country_code') as string).toUpperCase();

  const { error } = await supabase
    .from('user_profiles')
    .update({
      full_name: fullName,
      display_name: displayName,
      country_code: countryCode,
      updated_at: new Date().toISOString(),
    })
    .eq('id', user.id);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath('/profile');
  revalidatePath('/dashboard');
  revalidatePath('/', 'layout');

  return { success: true };
}
