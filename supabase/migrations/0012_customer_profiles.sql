-- 0012: private customer profile details, isolated by authenticated user id.

CREATE TABLE IF NOT EXISTS public.customer_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '' CHECK (char_length(full_name) <= 80),
  phone text NOT NULL DEFAULT '' CHECK (char_length(phone) <= 24),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.customer_profiles ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.customer_profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.customer_profiles TO authenticated;
GRANT UPDATE (full_name, phone) ON TABLE public.customer_profiles TO authenticated;

DROP POLICY IF EXISTS "customers_read_own_profile" ON public.customer_profiles;
CREATE POLICY "customers_read_own_profile"
ON public.customer_profiles
FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "customers_update_own_profile" ON public.customer_profiles;
CREATE POLICY "customers_update_own_profile"
ON public.customer_profiles
FOR UPDATE TO authenticated
USING (user_id = (SELECT auth.uid()))
WITH CHECK (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.handle_new_customer_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.customer_profiles (user_id, full_name, phone)
  VALUES (
    NEW.id,
    left(trim(coalesce(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', '')), 80),
    left(trim(coalesce(NEW.phone, '')), 24)
  )
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_customer_profile() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created_customer_profile ON auth.users;
CREATE TRIGGER on_auth_user_created_customer_profile
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_customer_profile();

-- Backfill accounts created before this profile feature.
INSERT INTO public.customer_profiles (user_id, full_name, phone)
SELECT
  u.id,
  left(trim(coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', '')), 80),
  left(trim(coalesce(u.phone, '')), 24)
FROM auth.users u
ON CONFLICT (user_id) DO NOTHING;

DROP TRIGGER IF EXISTS customer_profiles_set_updated_at ON public.customer_profiles;
CREATE TRIGGER customer_profiles_set_updated_at
BEFORE UPDATE ON public.customer_profiles
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();