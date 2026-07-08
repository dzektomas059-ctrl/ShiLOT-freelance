export const SUPABASE_URL = 'https://lxvukurfxnienvshqyvy.supabase.co'
export const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx4dnVrdXJmeG5pZW52c2hxeXZ5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgyODU3NTcsImV4cCI6MjA5Mzg2MTc1N30.AMKzN-9CzKe1TATXsK73NQLbIGKDUfMmcYMAX5lTuvM'
export const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  realtime: { params: { eventsPerSecond: 10 } }
})
export const PAYGATE_WALLET = '0xE9ef98221E8b8D28DB40D4245E08920ffe3617C9'

export const PLATFORM_COMMISSION = 0.07

export const REF_CONFIG = {
  ORDER_COMMISSION: 0.03,
  SUBSCRIPTION_COMMISSION: 0.07
}
