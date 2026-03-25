-- =============================================================================
-- Fix: handle_new_user trigger for Supabase Auth
-- =============================================================================
-- The original trigger ran as SECURITY DEFINER but without setting
-- a search_path, which causes Supabase to fail when the trigger
-- can't resolve the 'user_profiles' table or 'user_role' enum.
--
-- Additionally, we wrap the insert in an EXCEPTION block so that
-- if the trigger fails for any reason, it doesn't block user signup.
-- =============================================================================

-- Drop the existing trigger first
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- Recreate the function with explicit search_path
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.user_profiles (id, full_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    NEW.raw_user_meta_data ->> 'avatar_url'
  );
  
  -- Auto-confirm email for local dev testing
  UPDATE auth.users SET email_confirmed_at = now() WHERE id = NEW.id;

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    -- Log but don't block signup; profile can be created on first login
    RAISE WARNING 'handle_new_user failed for %: %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Recreate the trigger
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
