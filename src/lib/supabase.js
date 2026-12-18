import { createClient } from '@supabase/supabase-js'

// Publishable (anon) key only — safe for browser use. Never put a
// service_role key here; all writes go through Supabase Auth + RLS.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null
