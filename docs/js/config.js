export const SUPABASE_URL = 'https://lxvukurfxnienvshqyvy.supabase.co'
export const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx4dnVrdXJmeG5pZW52c2hxeXZ5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgyODU3NTcsImV4cCI6MjA5Mzg2MTc1N30.AMKzN-9CzKe1TATXsK73NQLbIGKDUfMmcYMAX5lTuvM'

function createSafeSupabaseClient() {
  if (typeof supabase !== 'undefined' && supabase && typeof supabase.createClient === 'function') {
    try {
      return supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
        realtime: { params: { eventsPerSecond: 10 } }
      });
    } catch (e) {
      console.error('Ошибка инициализации клиента Supabase:', e);
    }
  } else {
    console.error('Библиотека @supabase/supabase-js не загрузилась (window.supabase is undefined)');
  }
  return {
    from: () => ({
      select: () => ({
        eq: () => ({ single: async () => ({ data: null, error: { message: 'Supabase клиент не инициализирован' } }), limit: async () => ({ data: [], error: { message: 'Supabase клиент не инициализирован' } }) }),
        order: () => ({ range: async () => ({ data: [], error: { message: 'Supabase клиент не инициализирован' } }), limit: async () => ({ data: [], error: { message: 'Supabase клиент не инициализирован' } }) }),
        range: async () => ({ data: [], error: { message: 'Supabase клиент не инициализирован' } }),
        limit: async () => ({ data: [], error: { message: 'Supabase клиент не инициализирован' } }),
        single: async () => ({ data: null, error: { message: 'Supabase клиент не инициализирован' } })
      }),
      insert: async () => ({ data: null, error: { message: 'Supabase клиент не инициализирован' } }),
      update: () => ({ eq: async () => ({ data: null, error: { message: 'Supabase клиент не инициализирован' } }), in: async () => ({ data: null, error: { message: 'Supabase клиент не инициализирован' } }) }),
      delete: () => ({ eq: async () => ({ data: null, error: { message: 'Supabase клиент не инициализирован' } }) })
    }),
    auth: {
      getSession: async () => ({ data: { session: null }, error: { message: 'Supabase клиент не инициализирован' } }),
      setSession: async () => ({ data: null, error: { message: 'Supabase клиент не инициализирован' } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      signOut: async () => ({ error: null })
    },
    channel: () => ({ on: () => ({ subscribe: () => {} }), unsubscribe: () => {} }),
    rpc: async () => ({ data: null, error: { message: 'Supabase клиент не инициализирован' } }),
    storage: { from: () => ({ upload: async () => ({ error: { message: 'Supabase клиент не инициализирован' } }) }) }
  };
}

export const sb = createSafeSupabaseClient()
export const PAYGATE_WALLET = '0xE9ef98221E8b8D28DB40D4245E08920ffe3617C9'

export const PLATFORM_COMMISSION = 0.07

export const REF_CONFIG = {
  ORDER_COMMISSION: 0.03,
  SUBSCRIPTION_COMMISSION: 0.07
}
