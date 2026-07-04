export const SUPABASE_URL = 'https://lxvukurfxnienvshqyvy.supabase.co'
export const SUPABASE_KEY = 'sb_publishable_wXIBQHth3nBiLKmLOgzlkw_iEeBzfki'
export const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  realtime: { params: { eventsPerSecond: 10 } }
})
