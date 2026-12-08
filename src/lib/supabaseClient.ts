import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl) {
  throw new Error(
    'Variável de ambiente VITE_SUPABASE_URL ausente. Defina-a em .env.local (ver .env.example).'
  )
}

if (!supabaseAnonKey) {
  throw new Error(
    'Variável de ambiente VITE_SUPABASE_ANON_KEY ausente. Defina-a em .env.local (ver .env.example).'
  )
}

export const supabaseClient: SupabaseClient = createClient(supabaseUrl, supabaseAnonKey)
