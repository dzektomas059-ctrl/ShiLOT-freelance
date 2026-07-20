export const SUPABASE_URL = 'https://lxvukurfxnienvshqyvy.supabase.co'
export const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx4dnVrdXJmeG5pZW52c2hxeXZ5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgyODU3NTcsImV4cCI6MjA5Mzg2MTc1N30.AMKzN-9CzKe1TATXsK73NQLbIGKDUfMmcYMAX5lTuvM'

var _client = null
var _gaveUp = false

function tryInit() {
  if (_client) return true
  if (_gaveUp) return false
  if (typeof supabase !== 'undefined' && supabase && typeof supabase.createClient === 'function') {
    try {
      _client = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
        realtime: { params: { eventsPerSecond: 10 } }
      })
      return true
    } catch (e) {
      console.error('[config] createClient error:', e)
      _gaveUp = true
      setTimeout(function() { _gaveUp = false; console.warn('[config] _gaveUp reset — retrying...') }, 5000)
    }
  }
  return false
}

var _stub = {
  from: function() { return {
    select: function() { return {
      eq: function() { return { order: function() { return { range: async function() { return { data: [], error: { message: 'Supabase клиент не инициализирован' } } }, limit: async function() { return { data: [], error: { message: 'Supabase клиент не инициализирован' } } } } }, range: async function() { return { data: [], error: { message: 'Supabase клиент не инициализирован' } } }, limit: async function() { return { data: [], error: { message: 'Supabase клиент не инициализирован' } } }, single: async function() { return { data: null, error: { message: 'Supabase клиент не инициализирован' } } } } },
      order: function() { return { range: async function() { return { data: [], error: { message: 'Supabase клиент не инициализирован' } } }, limit: async function() { return { data: [], error: { message: 'Supabase клиент не инициализирован' } } } } },
      range: async function() { return { data: [], error: { message: 'Supabase клиент не инициализирован' } } },
      limit: async function() { return { data: [], error: { message: 'Supabase клиент не инициализирован' } } },
      single: async function() { return { data: null, error: { message: 'Supabase клиент не инициализирован' } } }
    } },
    insert: async function() { return { data: null, error: { message: 'Supabase клиент не инициализирован' } } },
    update: function() { return { eq: async function() { return { data: null, error: { message: 'Supabase клиент не инициализирован' } } }, in: async function() { return { data: null, error: { message: 'Supabase клиент не инициализирован' } } } } },
    delete: function() { return { eq: async function() { return { data: null, error: { message: 'Supabase клиент не инициализирован' } } } } }
  } },
  auth: {
    getSession: async function() { return { data: { session: null }, error: { message: 'Supabase клиент не инициализирован' } } },
    setSession: async function() { return { data: null, error: { message: 'Supabase клиент не инициализирован' } } },
    onAuthStateChange: function() { return { data: { subscription: { unsubscribe: function() {} } } } },
    signOut: async function() { return { error: null } },
    signInWithOAuth: async function() {
      console.warn('[config] Supabase client not initialized — Google OAuth unavailable, retrying...')
      tryInit()
      if (_client) return _client.auth.signInWithOAuth.apply(_client.auth, arguments)
      return { data: null, error: { message: 'Supabase клиент не инициализирован — Google OAuth недоступен' } }
    }
  },
  channel: function() { return { on: function() { return this }, subscribe: function(cb) { if (typeof cb === 'function') cb('SUBSCRIBED') }, unsubscribe: function() {} } },
  removeChannel: function() {},
  realtime: { setAuth: function() {} },
  rpc: async function() { return { data: null, error: { message: 'Supabase клиент не инициализирован' } } },
  storage: { from: function() { return { upload: async function() { return { error: { message: 'Supabase клиент не инициализирован' } } } } } }
}

tryInit()

if (!_client) {
  console.warn('[config] supabase UMD global not found — will retry on first access')
}

export var sb = _client !== null
  ? _client
  : new Proxy({}, {
      get: function(_, prop) {
        if (!_client && !_gaveUp) tryInit()
        if (_client) {
          return typeof _client[prop] === 'function' ? _client[prop].bind(_client) : _client[prop]
        }
        if (!_gaveUp) console.warn('[config] stub used for "' + prop + '" — retrying later')
        return _stub[prop]
      }
    })

export const PAYGATE_WALLET = '0xE9ef98221E8b8D28DB40D4245E08920ffe3617C9'

export const PLATFORM_COMMISSION = 0.07

export const REF_CONFIG = {
  ORDER_COMMISSION: 0.03,
  SUBSCRIPTION_COMMISSION: 0.07
}
