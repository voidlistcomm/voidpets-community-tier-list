-- Account banning for the Voidpets Field Guide.
--
-- Banning blocks sign-in at the Auth level: ban_user() sets
-- auth.users.banned_until 100 years out, which makes sign-in fail
-- and fails token refresh, so a banned user is locked out even
-- mid-session. It does NOT delete the user's existing votes or
-- comments — those stay visible until removed separately.
--
-- Only admins can ban/unban, and the check lives in the
-- security-definer functions (which read the caller's own profiles
-- row server-side), so the app can never ban anyone by calling the
-- table directly: public.banned_users is readable/writable only by
-- admins, and there is no UPDATE policy on it at all.
--
-- Allen (eastcottallen@gmail.com, b084dd55-d901-4bd2-a7ea-dd779026a0fb)
-- is made the only admin here. Nobody can ban themselves or another
-- admin — the function refuses both.
--
-- NOTE: the live public.profiles table has NO is_admin column yet
-- (a previous migration wrongly assumed one — do not assume it
-- exists). This file adds it. The app reads is_admin in a separate
-- guarded query, so before this migration runs the admin panel
-- simply does not appear and nothing else breaks.
--
-- Run this in the Supabase SQL Editor for project
-- voidpets-community-tier-list (ref ewcqmkjkvborcvsryyxk). Idempotent:
-- safe to re-run.
--
-- Sanity checks after running (in the SQL Editor):
--   SELECT id, username, is_admin FROM public.profiles
--     WHERE id = 'b084dd55-d901-4bd2-a7ea-dd779026a0fb';
--     -- one row, is_admin = true
--   SELECT count(*) FROM public.banned_users;  -- 0
--   SELECT proname FROM pg_proc WHERE proname IN ('ban_user', 'unban_user');
--     -- both rows present

-- 1. Admin flag on profiles -------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_admin boolean NOT NULL DEFAULT false;

UPDATE public.profiles
  SET is_admin = true
  WHERE id = 'b084dd55-d901-4bd2-a7ea-dd779026a0fb';

-- 2. Ban log ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.banned_users (
  target_user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  banned_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.banned_users ENABLE ROW LEVEL SECURITY;

-- Only admins can read the ban log. The admin check reads
-- public.profiles, whose SELECT policy is public (USING true), so the
-- subquery evaluates for any signed-in caller.
DROP POLICY IF EXISTS "banned_users_select_admin" ON public.banned_users;
CREATE POLICY "banned_users_select_admin" ON public.banned_users
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true));

-- Only admins can write the ban log (the app bans/unbans through the
-- functions below, which bypass RLS — this policy is the backstop for
-- direct table access, and there is deliberately no UPDATE policy).
DROP POLICY IF EXISTS "banned_users_insert_admin" ON public.banned_users;
CREATE POLICY "banned_users_insert_admin" ON public.banned_users
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true));

DROP POLICY IF EXISTS "banned_users_delete_admin" ON public.banned_users;
CREATE POLICY "banned_users_delete_admin" ON public.banned_users
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true));

-- 3. Ban / unban functions ----------------------------------------------
-- Security definer: runs as the function owner (postgres), so it can
-- update auth.users.banned_until and the log table regardless of the
-- caller's RLS. The admin check inside is the real gate.
CREATE OR REPLACE FUNCTION public.ban_user(p_target_user_id uuid, p_reason text DEFAULT NULL)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_admin boolean;
  v_target_is_admin boolean;
  v_rows integer;
BEGIN
  -- Caller must be an admin.
  SELECT is_admin INTO v_is_admin FROM public.profiles WHERE id = auth.uid();
  IF v_is_admin IS NOT TRUE THEN
    RAISE EXCEPTION 'not an admin';
  END IF;
  -- Nobody can ban themselves.
  IF p_target_user_id = auth.uid() THEN
    RAISE EXCEPTION 'cannot ban yourself';
  END IF;
  -- Nobody can ban another admin.
  SELECT is_admin INTO v_target_is_admin FROM public.profiles WHERE id = p_target_user_id;
  IF v_target_is_admin IS TRUE THEN
    RAISE EXCEPTION 'cannot ban an admin';
  END IF;
  -- The target must be a real auth user.
  UPDATE auth.users SET banned_until = now() + interval '100 years' WHERE id = p_target_user_id;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows = 0 THEN
    RAISE EXCEPTION 'user not found';
  END IF;
  INSERT INTO public.banned_users (target_user_id, banned_by, reason)
    VALUES (p_target_user_id, auth.uid(), p_reason)
    ON CONFLICT (target_user_id) DO UPDATE SET banned_by = EXCLUDED.banned_by, reason = EXCLUDED.reason, created_at = now();
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.unban_user(p_target_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_admin boolean;
BEGIN
  SELECT is_admin INTO v_is_admin FROM public.profiles WHERE id = auth.uid();
  IF v_is_admin IS NOT TRUE THEN
    RAISE EXCEPTION 'not an admin';
  END IF;
  UPDATE auth.users SET banned_until = NULL WHERE id = p_target_user_id;
  DELETE FROM public.banned_users WHERE target_user_id = p_target_user_id;
  RETURN true;
END;
$$;

GRANT EXECUTE ON FUNCTION public.ban_user(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.unban_user(uuid) TO authenticated;
